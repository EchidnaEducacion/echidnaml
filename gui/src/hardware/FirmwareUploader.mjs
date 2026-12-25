// Writes a program to an ATmega328P through its bootloader (STK500v1 protocol).
const PAGE_SIZE = 128;
// The oldest bootloader starts here. Programs must end before it.
const BOOTLOADER_START = 0x7000;
// Optiboot (Arduino UNO, EchidnaBlack2) and the old Arduino Nano bootloader.
const BAUD_RATES = [115200, 57600];
const ROUNDS = 2;
const SYNC_ATTEMPTS = 5;
const SYNC_TIMEOUT_MS = 200;
const REPLY_TIMEOUT_MS = 1000;
const CLOSE_TIMEOUT_MS = 2000;
const SIGNATURE = [0x1E, 0x95, 0x0F];

const GET_SYNC = 0x30;
const ENTER_PROGMODE = 0x50;
const LEAVE_PROGMODE = 0x51;
const LOAD_ADDRESS = 0x55;
const PROG_PAGE = 0x64;
const READ_PAGE = 0x74;
const READ_SIGN = 0x75;
const FLASH = 0x46;
const CRC_EOP = 0x20;
const IN_SYNC = 0x14;
const OK = 0x10;

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function within(promise, ms, message) {
    let timer;
    const timeout = new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Returns the program as whole flash pages, padded with 0xFF. */
export function parseIntelHex(text) {
    const memory = new Uint8Array(BOOTLOADER_START).fill(0xFF);
    let end = 0;
    let finished = false;
    for (const line of text.split(/\r?\n/)) {
        if (!line) continue;
        if (finished || !/^:([0-9a-f]{2}){5,}$/i.test(line)) throw new Error('Invalid Intel HEX record');
        const record = Uint8Array.from(line.slice(1).match(/../g), byte => parseInt(byte, 16));
        const [length, high, low, type] = record;
        if (record.length !== length + 5 || record.reduce((sum, byte) => sum + byte, 0) & 0xFF) {
            throw new Error('Corrupt Intel HEX record');
        }
        if (type === 1) {
            finished = true;
        } else if (type === 0) {
            const address = high << 8 | low;
            if (address + length > BOOTLOADER_START) throw new Error('The program overlaps the bootloader');
            memory.set(record.subarray(4, 4 + length), address);
            end = Math.max(end, address + length);
        } else {
            throw new Error(`Unsupported Intel HEX record type ${type}`);
        }
    }
    if (!finished || !end) throw new Error('Incomplete Intel HEX file');
    return memory.slice(0, Math.ceil(end / PAGE_SIZE) * PAGE_SIZE);
}

class Bootloader {
    constructor(port) {
        this.port = port;
        this.received = [];
    }

    async open(baudRate) {
        await this.port.open({ baudRate });
        this.reader = this.port.readable.getReader();
        this.writer = this.port.writable.getWriter();
        this.reading = this.readLoop();
    }

    async readLoop() {
        try {
            for (;;) {
                const { value, done } = await this.reader.read();
                if (done) break;
                this.received.push(...value);
                this.notify?.();
            }
            this.failure = new Error('Serial port closed');
        } catch (error) {
            this.failure = error;
        }
        this.notify?.();
    }

    async close() {
        const closing = (async () => {
            await this.reader?.cancel().catch(() => {});
            await this.reading;
            this.reader?.releaseLock();
            // Discard anything a lost board did not accept, or closing would wait for it.
            await this.writer?.abort().catch(() => {});
            this.writer?.releaseLock();
            await this.port.close();
        })();
        await within(closing, CLOSE_TIMEOUT_MS, 'The serial port did not close').catch(console.error);
    }

    /** The board resets when DTR goes from high to low, which starts the bootloader. */
    async reset() {
        await this.port.setSignals({ dataTerminalReady: false, requestToSend: false });
        await delay(250);
        await this.port.setSignals({ dataTerminalReady: true, requestToSend: true });
        await delay(100);
        this.received.length = 0;
    }

    async waitFor(isReady, timeoutMs) {
        const ready = new Promise((resolve, reject) => {
            this.notify = () => {
                if (isReady()) resolve();
                else if (this.failure) reject(this.failure);
            };
            this.notify();
        });
        try {
            await within(ready, timeoutMs, 'The bootloader does not respond');
        } finally {
            this.notify = null;
        }
    }

    write(bytes) {
        return within(this.writer.write(Uint8Array.from(bytes)), REPLY_TIMEOUT_MS, 'The board does not accept data');
    }

    async command(bytes, replyLength = 0) {
        await this.write([...bytes, CRC_EOP]);
        await this.waitFor(() => this.received.length >= replyLength + 2, REPLY_TIMEOUT_MS);
        const reply = this.received.splice(0, replyLength + 2);
        if (reply[0] !== IN_SYNC || reply.at(-1) !== OK) throw new Error('Unexpected bootloader reply');
        return reply.slice(1, -1);
    }

    async sync() {
        for (let attempt = 0; attempt < SYNC_ATTEMPTS; attempt++) {
            await this.write([GET_SYNC, CRC_EOP]);
            try {
                await this.waitFor(() => this.received.at(-2) === IN_SYNC && this.received.at(-1) === OK, SYNC_TIMEOUT_MS);
            } catch (error) {
                if (this.failure) throw error;
                continue;
            }
            // Drop late replies to earlier attempts.
            await delay(50);
            this.received.length = 0;
            return true;
        }
        return false;
    }

    loadAddress(address) {
        const word = address >> 1;
        return this.command([LOAD_ADDRESS, word & 0xFF, word >> 8]);
    }
}

async function connect(port) {
    for (let round = 0; round < ROUNDS; round++) {
        for (const baudRate of BAUD_RATES) {
            const bootloader = new Bootloader(port);
            try {
                await bootloader.open(baudRate);
                await bootloader.reset();
                if (await bootloader.sync()) return bootloader;
            } catch (error) {
                await bootloader.close();
                throw error;
            }
            await bootloader.close();
        }
    }
    throw new Error('Bootloader not found');
}

/**
 * Writes and verifies a program. The port must be closed and is always left closed.
 * onProgress receives a fraction from 0 to 1.
 */
export async function uploadFirmware(port, hex, onProgress = () => {}) {
    const program = parseIntelHex(hex);
    const bootloader = await connect(port);
    try {
        const signature = await bootloader.command([READ_SIGN], SIGNATURE.length);
        // Other kinds of boards use the same USB chip.
        if (signature.some((byte, index) => byte !== SIGNATURE[index])) throw new Error('The board is not an ATmega328P');
        await bootloader.command([ENTER_PROGMODE]);

        const pageHeader = command => [command, PAGE_SIZE >> 8, PAGE_SIZE & 0xFF, FLASH];
        for (let address = 0; address < program.length; address += PAGE_SIZE) {
            await bootloader.loadAddress(address);
            await bootloader.command([...pageHeader(PROG_PAGE), ...program.subarray(address, address + PAGE_SIZE)]);
            onProgress((address + PAGE_SIZE) / program.length / 2);
        }
        for (let address = 0; address < program.length; address += PAGE_SIZE) {
            await bootloader.loadAddress(address);
            const page = await bootloader.command(pageHeader(READ_PAGE), PAGE_SIZE);
            if (page.some((byte, index) => byte !== program[address + index])) {
                throw new Error(`Verification failed at 0x${address.toString(16)}`);
            }
            onProgress(0.5 + (address + PAGE_SIZE) / program.length / 2);
        }
        await bootloader.command([LEAVE_PROGMODE]);
    } finally {
        await bootloader.close();
    }
}
