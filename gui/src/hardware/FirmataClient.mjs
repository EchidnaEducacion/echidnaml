// Extracted from echidna-firmata-test at 7e41902.
export class FirmataClient {
  static DIGITAL_MESSAGE = 0x90;
  static ANALOG_MESSAGE  = 0xE0;
  static REPORT_ANALOG   = 0xC0;
  static REPORT_DIGITAL  = 0xD0;
  static SET_PIN_MODE    = 0xF4;
  static SYSTEM_RESET    = 0xFF;
  static START_SYSEX     = 0xF0;
  static END_SYSEX       = 0xF7;
  static PROTOCOL_VERSION = 0xF9;
  static I2C_REQUEST     = 0x76;
  static I2C_REPLY       = 0x77;
  static I2C_CONFIG      = 0x78;

  static INPUT        = 0x00;
  static OUTPUT       = 0x01;
  static ANALOG       = 0x02;
  static PWM          = 0x03;
  static INPUT_PULLUP = 0x0B;
  static I2C_WRITE    = 0x00;
  static I2C_READ     = 0x08;

  constructor() {
    this.port = null;
    this.writer = null;
    this._reader = null;
    this.connected = false;

    this.analogValues = new Array(16).fill(0);
    this.digitalInputState = [0, 0];
    this.digitalOutputState = [0, 0];

    this.onAnalogMessage = null;
    this.onDigitalMessage = null;
    this.onI2CReply = null;

    this._currentCommand = 0;
    this._currentChannel = 0;
    this._dataBuffer = [];
    this._expectedBytes = 0;
    this._inSysex = false;
    this._sysexBuffer = [];
    this._pendingI2CReads = new Map();
  }

  async connect(port) {
    await port.open({ baudRate: 57600 });
    this.port = port;
    this.writer = port.writable.getWriter();
    this.connected = true;
    this.reading = this._startReading();
    // Opening the port resets the Arduino. Wait for its bootloader.
    await this._delay(2500);
    await this._send([FirmataClient.SYSTEM_RESET]);
    await this._delay(500);
    await this._request('version', [FirmataClient.PROTOCOL_VERSION], 7000);
  }

  async disconnect() {
    this.connected = false;
    this._rejectRequests();
    const port = this.port;
    this.port = null;
    if (!port) return;
    try {
      await this._reader?.cancel();
    } finally {
      await this.reading;
      this.writer?.releaseLock();
      this.writer = null;
      await port.close();
    }
  }

  _rejectRequests() {
    for (const pending of this._pendingI2CReads.values()) {
      clearTimeout(pending.timeoutId);
      pending.reject(new Error('Puerto serie desconectado'));
    }
    this._pendingI2CReads.clear();
  }

  async _startReading() {
    const reader = this.port.readable.getReader();
    this._reader = reader;
    try {
      while (this.connected) {
        const { value, done } = await reader.read();
        if (done) break;
        for (const byte of value) this._parseByte(byte);
      }
    } catch (error) {
      if (this.connected) this.readError = error;
    } finally {
      reader.releaseLock();
      this._reader = null;
      if (this.connected) {
        this.connected = false;
        this._rejectRequests();
        this.onDisconnect?.(this.readError);
      }
    }
  }

  _parseByte(byte) {
    if (this._inSysex) {
      if (byte === FirmataClient.END_SYSEX) {
        this._inSysex = false;
        this._processSysexMessage(this._sysexBuffer);
        this._sysexBuffer = [];
      } else {
        this._sysexBuffer.push(byte);
      }
      return;
    }
    if (byte >= 0x80) {
      this._expectedBytes = 0;
      if (byte === FirmataClient.START_SYSEX) {
        this._inSysex = true;
        this._sysexBuffer = [];
        return;
      }
      const cmd = byte & 0xF0;
      const ch  = byte & 0x0F;
      if (cmd === FirmataClient.ANALOG_MESSAGE || cmd === FirmataClient.DIGITAL_MESSAGE) {
        this._currentCommand = cmd;
        this._currentChannel = ch;
        this._dataBuffer = [];
        this._expectedBytes = 2;
      } else if (byte === FirmataClient.PROTOCOL_VERSION) {
        this._dataBuffer = [];
        this._expectedBytes = 2;
        this._currentCommand = byte;
      }
    } else if (this._expectedBytes > 0) {
      this._dataBuffer.push(byte);
      this._expectedBytes--;
      if (this._expectedBytes === 0) this._processMessage();
    }
  }

  _processSysexMessage(data) {
    if (!data.length) return;
    const command = data[0];
    const payload = data.slice(1);
    if (command === FirmataClient.I2C_REPLY) {
      const address = payload[0] | (payload[1] << 7);
      const register = payload[2] | (payload[3] << 7);
      const bytes = [];
      for (let i = 4; i < payload.length; i += 2) {
        const lsb = payload[i] ?? 0;
        const msb = payload[i + 1] ?? 0;
        bytes.push(lsb | (msb << 7));
      }
      const key = `${address}:${register}`;
      this._resolveRequest(key, bytes);
      if (this.onI2CReply) this.onI2CReply(address, register, bytes);
    }
  }

  _processMessage() {
    const val = this._dataBuffer[0] | (this._dataBuffer[1] << 7);
    if (this._currentCommand === FirmataClient.PROTOCOL_VERSION) {
      this._resolveRequest('version', this._dataBuffer);
    } else if (this._currentCommand === FirmataClient.ANALOG_MESSAGE) {
      this.analogValues[this._currentChannel] = val;
      if (this.onAnalogMessage) this.onAnalogMessage(this._currentChannel, val);
    } else if (this._currentCommand === FirmataClient.DIGITAL_MESSAGE) {
      this.digitalInputState[this._currentChannel] = val;
      if (this.onDigitalMessage) this.onDigitalMessage(this._currentChannel, val);
    }
  }

  async _send(data) {
    if (!this.connected) throw new Error('Puerto serie desconectado');
    await this.writer.write(new Uint8Array(data));
  }

  _delay(ms) { return new Promise(r => setTimeout(r, ms)); }

  async setPinMode(pin, mode) {
    await this._send([FirmataClient.SET_PIN_MODE, pin, mode]);
  }

  async digitalWrite(pin, value) {
    const port = pin >> 3;
    const bit = pin & 7;
    if (value) this.digitalOutputState[port] |= (1 << bit);
    else       this.digitalOutputState[port] &= ~(1 << bit);
    const v = this.digitalOutputState[port];
    await this._send([FirmataClient.DIGITAL_MESSAGE | port, v & 0x7F, (v >> 7) & 0x7F]);
  }

  async analogWrite(pin, value) {
    const data = [value & 0x7F, (value >> 7) & 0x7F];
    await this._send(pin < 16
      ? [FirmataClient.ANALOG_MESSAGE | pin, ...data]
      : [0xF0, 0x6F, pin, ...data, 0xF7]);
  }

  async servoConfig(pin, min, max) {
    await this._send([0xF0, 0x70, pin, min & 0x7F, min >> 7, max & 0x7F, max >> 7, 0xF7]);
  }

  async reportAnalog(channel, enable) {
    await this._send([FirmataClient.REPORT_ANALOG | channel, enable ? 1 : 0]);
  }

  async reportDigital(port, enable) {
    await this._send([FirmataClient.REPORT_DIGITAL | port, enable ? 1 : 0]);
  }

  async i2cConfig(delayUs = 0) {
    await this._send([
      FirmataClient.START_SYSEX,
      FirmataClient.I2C_CONFIG,
      delayUs & 0x7F,
      (delayUs >> 7) & 0x7F,
      FirmataClient.END_SYSEX
    ]);
  }

  async i2cWrite(address, register, bytes) {
    const payload = [FirmataClient.START_SYSEX, FirmataClient.I2C_REQUEST, address, FirmataClient.I2C_WRITE];
    payload.push(register & 0x7F, (register >> 7) & 0x7F);
    for (const byte of bytes) {
      payload.push(byte & 0x7F, (byte >> 7) & 0x7F);
    }
    payload.push(FirmataClient.END_SYSEX);
    await this._send(payload);
  }

  i2cReadOnce(address, register, numBytes, timeoutMs = 800) {
    return this._request(`${address}:${register}`, [
      FirmataClient.START_SYSEX,
      FirmataClient.I2C_REQUEST,
      address,
      FirmataClient.I2C_READ,
      register & 0x7F,
      (register >> 7) & 0x7F,
      numBytes & 0x7F,
      (numBytes >> 7) & 0x7F,
      FirmataClient.END_SYSEX
    ], timeoutMs);
  }

  _resolveRequest(key, value) {
    const pending = this._pendingI2CReads.get(key);
    if (!pending) return;
    clearTimeout(pending.timeoutId);
    this._pendingI2CReads.delete(key);
    pending.resolve(value);
  }

  async _request(key, packet, timeoutMs) {
    if (this._pendingI2CReads.has(key)) throw new Error(`Petición pendiente: ${key}`);
    const response = new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this._pendingI2CReads.delete(key);
        reject(new DOMException(`Firmata: ${key}`, 'TimeoutError'));
      }, timeoutMs);
      this._pendingI2CReads.set(key, { resolve, reject, timeoutId });
    });
    try {
      const [value] = await Promise.all([response, this._send(packet)]);
      return value;
    } finally {
      this._resolveRequest(key);
    }
  }

  getDigitalPin(pin) {
    return (this.digitalInputState[pin >> 3] >> (pin & 7)) & 1;
  }
}
