import { BoardCommands } from './BoardCommands.cjs'

const pair=n=>[n&127,n>>7&127]
const number=(a,b)=>a|(b<<7)

function firmata(send,ready){
  const ports={}, listeners={}, pins=Array(22).fill(true)
  const pinModes = new Map()
  const digitalValues = new Map()
  const sysex=(...args)=>send(240,...args,247)
  const analogWrite=(p,v)=>send(224|p,...pair(v))
  function subscribe(key,fn){
    ;(listeners[key]??=[]).push(fn)
  }
  function report(key,value){
    for(const fn of listeners[key]||[]) fn(value)
  }
  let frame=[], detected=false
  function receive(byte){
    if(byte===247 && frame[0]===240){
      const [,kind,...data]=frame
      frame=[]
      if(kind===121 && data.length>=2) detect()
      if(kind===119){
        const decoded=[]
        for(let i=0;i<data.length;i+=2) decoded.push(number(data[i],data[i+1]))
        const [addr,reg,...values]=decoded
        if(addr===24 && data.length%2===0)
          report('i'+(reg===40?168:reg),values)
      }
    } else if(byte>=128) frame=[byte]
    else if(frame.length){
      frame.push(byte)
      if(frame.length!==3||frame[0]===240) return
      const [status,l,h]=frame
      frame=[]
      const channel=status&15, value=number(l,h)
      if(status===249) detect()
      if(status>>4===14) report('a'+channel,value)
      if(status>>4===9) {
        for(let bit=0;bit<8;bit++) {
          const pin = channel*8+bit
          if(pinModes.get(pin)!==0) continue
          const sampled = value>>bit&1
          digitalValues.set(pin,sampled)
          report('d'+pin,sampled)
        }
      }
    }
  }
  function detect(){
    if(detected) return
    detected=true
    ready()
  }
  return {
    receive,pins,HIGH:1,LOW:0,MODES:{INPUT:0,OUTPUT:1,ANALOG:2,PWM:3,SERVO:4},
    // A0 starts at physical pin 14. Reports use channel numbers.
    pinMode(p,m){
      const pin = m===2 ? 14+Number(p) : Number(p)
      if(!Number.isInteger(pin) || pinModes.get(pin)===m) return
      pinModes.set(pin,m)
      digitalValues.delete(pin)
      send(244,pin,m)
    },
    analogWrite,
    digitalWrite(p,v){
      const bank=p>>3, mask=1<<(p&7)
      ports[bank]=Number(v)?ports[bank]|mask:ports[bank]&~mask
      send(144|bank,...pair(ports[bank]))
    },
    servoConfig:(p,min,max)=>sysex(112,+p,...pair(min),...pair(max)),
    servoWrite:(p,v)=>p<16?analogWrite(p,v):sysex(111,+p,...pair(v)),
    digitalRead(p,fn){
      subscribe('d'+p,fn)
      send(208|(p>>3),1)
      if(digitalValues.has(Number(p))) fn(digitalValues.get(Number(p)))
    },
    analogRead(p,fn){
      subscribe('a'+p,fn)
      send(192|p,1)
    },
    systemReset:()=>send(255),
    i2cConfig:()=>sysex(120,0,0),
    i2cWrite:(a,r,v)=>sysex(118,a,0,...pair(r),...pair(v)),
    i2cReadOnce(a,r,n,fn){
      subscribe('i'+r,v=>{
        delete listeners['i'+r]
        fn(v)
      })
      sysex(118,a,8,...pair(r),...pair(n))
    },
    i2cRead(a,r,n,fn){
      subscribe('i'+r,fn)
      sysex(118,a,16,...pair(r),...pair(n))
    }
  }
}

export function createBoardSession({serial,publish}){
  let current, opening
  const blocked = new Set()
  const pendingCloses = new WeakMap()

  function disconnect(timeout = false, replacing = false) {
    if (!current) return
    const { reader, writer, port, controls, timer, presenceTimer, lost, serialDisconnect } = current
    current = null
    clearTimeout(timer)
    clearTimeout(controls.probe)
    clearTimeout(presenceTimer)
    port.removeEventListener?.('disconnect', lost)
    serial.removeEventListener?.('disconnect', serialDisconnect, true)

    const closing = (async () => {
      // Start cancellation without letting its completion hold the locks.
      reader?.cancel().catch(console.error)
      reader?.releaseLock()
      writer?.releaseLock()
      await port.close()
    })().catch(console.error).finally(() => pendingCloses.delete(port))
    pendingCloses.set(port, closing)

    if (!timeout) {
      publish('board-closed')
      if (!replacing) publish('board-disconnected')
    }
    return closing
  }

  async function waitForPortClose(port) {
    const closing = pendingCloses.get(port)
    if (!closing) return
    let timer
    try {
      await Promise.race([
        closing,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new DOMException('El puerto todavía se está cerrando.', 'TimeoutError')), 2000)
        })
      ])
    } finally {
      clearTimeout(timer)
    }
  }

  async function open(port){
    const replacing=!!current
    if(!replacing) publish('board-searching')
    try {
      port??=await serial.requestPort()
      if(!port) return current ? undefined : publish('board-not-found')
      if(replacing) publish('board-searching')
      if (current) void disconnect(false, true)
      await waitForPortClose(port)
      await port.open({baudRate:57600})
      const controls = new BoardCommands()
      const configurePinAndRead = controls.configurePinAndRead.bind(controls)
      controls.configurePinAndRead = (pin, mode, ...args) => {
        // A4/A5 carry the I2C bus on the LIS3DH profile.
        if (controls.isI2C && mode === controls.board.MODES.ANALOG && [4, 5].includes(Number(pin))) return
        configurePinAndRead(pin, mode, ...args)
      }
      const commands=Object.create(null)
      const key=port.path||port
      const session=current={port,controls,commands,pending:[]}
      const lost=session.lost=err=>{
        if(current!==session) return
        if(err instanceof Error) console.error(err)
        disconnect()
      }
      const serialDisconnect = session.serialDisconnect = event => {
        if (event.target === port) lost()
      }
      serial.addEventListener?.('disconnect', serialDisconnect, true)
      port.addEventListener?.('disconnect',lost)
      const reader=session.reader=port.readable.getReader()
      const writer=session.writer=port.writable.getWriter()
      if (typeof serial.getPorts === 'function') {
        const checkPresence = async () => {
          try {
            const ports = await serial.getPorts()
            if (current === session && !ports.includes(port)) lost()
          } catch {
            // Stream and disconnect events still work when port enumeration is unavailable.
          }
          if (current === session) session.presenceTimer = setTimeout(checkPresence, 1000)
        }
        session.presenceTimer = setTimeout(checkPresence, 1000)
      }
      const path=port.path??port.getInfo?.().usbProductId?.toString()??''
      function send(...bytes){
        if(current!==session) return
        try { Promise.resolve(writer.write(Uint8Array.from(bytes))).catch(lost) }
        catch(e){ lost(e) }
      }
      controls.io={emit:publish}
      controls.eventEmitter={emit(name,value){
        if(current!==session) return
        if(name==='change-port'){
          blocked.add(key)
          session.blocked=true
        }
        if(name==='board-ready') controls.board.isReady=true
        publish(name,value)
        if(name==='board-ready'){
          publish('echidna-board-type',value)
          publish('echidnalink-active-port',path)
          publish('board-connected')
        }
      }}
      controls.define_events({on:(name,fn)=>commands[name]=fn})
      controls.isI2C=!blocked.delete(key)
      controls.board=firmata(send,()=>{
        clearTimeout(session.timer)
        if (!controls.isI2C) {
          controls.eventEmitter.emit('board-ready', 'black')
          return
        }

        const board = controls.board
        board.i2cConfig()
        controls.probe = setTimeout(() => {
          controls.isI2C = false
          controls.eventEmitter.emit('change-port', path)
        }, 2000)
        board.i2cReadOnce(0x18, 0x0f, 1, data => {
          if (current !== session || session.blocked) return
          clearTimeout(controls.probe)
          controls.isI2C = data[0] === 0x33
          if (controls.isI2C) board.i2cWrite(0x18, 0x20, 0x57)
          else board.systemReset()
          controls.eventEmitter.emit('board-ready', controls.isI2C ? 'black-i2c' : 'black')
        })
      })
      publish('new-board-connected')
      session.timer=setTimeout(()=>{
        if(current!==session) return
        console.error('Timeout: Firmata no responde. Es posible que no esté instalado en la placa.')
        publish('firmata-not-detected')
        publish('firmata-not-found')
        disconnect(true)
      },10000)
      send(249)
      send(240,121,247)
      const started=opening
      async function pump(){
        while(current===session && !session.blocked){
          const {done,value}=await reader.read()
          if(opening===started && started) await started
          if(done) return lost()
          if(current!==session) return
          for(const byte of value){
            if(current!==session || session.blocked) break
            controls.board.receive(byte)
            // Black resets after publishing readiness, before the next byte.
            if(session.pending && controls.board.isReady){
              const queue=session.pending
              session.pending=null
              for(const run of queue) if(current===session) run()
            }
          }
        }
      }
      if(current===session) pump().catch(lost)
    } catch(e){
      if(port && current?.port===port) await disconnect()
      if(e.name!=='NotFoundError') console.error(e)
      if(!current) publish('board-not-found')
    }
  }
  return {
    get board(){ return current?.controls.board ?? null },
    connect(port){return opening??=open(port).finally(()=>opening=null)},
    retryBlocked(){
      if(current?.blocked) return opening??=open(current.port).finally(()=>opening=null)
    },
    async disconnect(){if(opening) await opening; await disconnect()},
    command(name,payload){
      const fn=current?.commands[name]
      if(!fn || current.blocked) return
      if(!current.pending) fn(payload)
      else if(current.controls.board.isReady || /^(read-|digital-input|analog-input)/.test(name))
        current.pending.push(()=>fn(payload))
    }
  }
}
