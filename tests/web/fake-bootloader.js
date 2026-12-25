// Serial port of a board with an STK500v1 bootloader and, once it is written, Firmata.
export function boardWithBootloader({ baudRate = 115200, signature = [0x1E, 0x95, 0x0F], corruptAt, dieAtPage } = {}) {
    const flash = new Uint8Array(0x8000).fill(0xFF);
    const board = {
        flash,
        baudRates: [],
        writtenPages: [],
        dieAtPage,
        openPorts: 0,
        inBootloader: false,
        get hasFirmata() { return flash[0] !== 0xFF && !board.inBootloader; }
    };
    let incoming;
    let currentRate;
    let address = 0;
    let dtr = true;
    const reply = (...data) => incoming.enqueue(Uint8Array.of(0x14, ...data, 0x10));

    function bootloader(bytes) {
        if (bytes.at(-1) !== 0x20) throw new Error('Missing end of command');
        switch (bytes[0]) {
        case 0x30: case 0x50: return reply();
        case 0x51: board.inBootloader = false; return reply();
        case 0x75: return reply(...signature);
        case 0x55: address = (bytes[1] | bytes[2] << 8) * 2; return reply();
        case 0x64: {
            const length = bytes[1] << 8 | bytes[2];
            if (bytes.length !== length + 5 || bytes[3] !== 0x46) throw new Error('Wrong page');
            if (board.writtenPages.length === board.dieAtPage) {
                return incoming.error(new DOMException('The device has been lost.', 'NetworkError'));
            }
            board.writtenPages.push(address);
            flash.set(bytes.slice(4, -1), address);
            if (corruptAt >= address && corruptAt < address + length) flash[corruptAt] ^= 1;
            return reply();
        }
        case 0x74: return reply(...flash.slice(address, address + (bytes[1] << 8 | bytes[2])));
        default: throw new Error(`Unknown command ${bytes[0]}`);
        }
    }

    function firmata(bytes) {
        if (bytes[0] === 0xF9) incoming.enqueue(Uint8Array.of(0xF9, 2, 5));
        if (bytes[1] === 0x76 && bytes[4] === 0x0F) {
            incoming.enqueue(Uint8Array.of(0xF0, 0x77, 0x18, 0, 0x0F, 0, 0x33, 0, 0xF7));
        }
    }

    board.port = {
        async open(options) {
            if (board.openPorts) throw new DOMException('The port is already open.', 'InvalidStateError');
            board.openPorts++;
            currentRate = options.baudRate;
            board.baudRates.push(currentRate);
            this.readable = new ReadableStream({ start: controller => { incoming = controller; } });
            this.writable = new WritableStream({
                write(data) {
                    if (board.inBootloader && currentRate === baudRate) bootloader([...data]);
                    else if (board.hasFirmata && currentRate === 57600) firmata([...data]);
                }
            });
        },
        async setSignals({ dataTerminalReady }) {
            if (dtr && !dataTerminalReady) board.inBootloader = false;
            if (!dtr && dataTerminalReady) board.inBootloader = true;
            dtr = dataTerminalReady;
        },
        async close() {
            if (this.readable.locked || this.writable.locked) throw new TypeError('Locked stream');
            board.openPorts--;
            // Without activity the bootloader starts the program.
            board.inBootloader = false;
        }
    };
    return board;
}
