import { BoardCommands } from './BoardCommands.cjs';
import { FirmataClient } from './FirmataClient.mjs';

const LIS3DH = 0x18;
const PRODUCT_IDS = [0x0043, 0x7523];
const CLOSE_TIMEOUT_MS = 2000;

export class WebSerialBoardAdapter extends BoardCommands {
    constructor(serial, emit) {
        super();
        this.serial = serial;
        this.emit = emit;
        this.io = { emit };
        this.commands = new Map();
        this.define_events({ on: (event, handler) => this.commands.set(event, handler) });
        this.serial?.addEventListener('connect', event => {
            if (event.target === this.lastPort) void this.open(this.lastPort);
        });
        this.serial?.addEventListener('disconnect', event => {
            const client = this.client;
            if (!client?.port || event.target !== client.port) return;
            if (this.board) void this.handleDisconnect(client);
            // While opening, closing makes openPort fail and report the error.
            else void this.close().catch(console.error);
        });
    }

    dispatch(event, data) {
        if (this.board?.isReady) this.commands.get(event)?.(data ?? {});
    }

    async selectPort() {
        if (!this.serial || this.connecting) return;
        this.connecting = true;
        try {
            const port = await this.serial.requestPort({
                filters: PRODUCT_IDS.map(usbProductId => ({
                    usbProductId, usbVendorId: usbProductId === 0x0043 ? 0x2341 : 0x1a86
                }))
            });
            await this.openPort(port);
        } catch (error) {
            if (error.name !== 'NotFoundError') this.reportError(error);
        } finally {
            this.connecting = false;
        }
    }

    async open(port) {
        if (this.connecting) return;
        this.connecting = true;
        try {
            await this.openPort(port);
        } catch (error) {
            this.reportError(error);
        } finally {
            this.connecting = false;
        }
    }

    reportError(error) {
        console.error(error);
        this.emit(error.name === 'TimeoutError' ? 'firmata-not-found' : 'board-not-found');
    }

    /** Installs Firmata on the last board that did not respond to it, and connects to it. */
    async uploadFirmata() {
        const port = this.portWithoutFirmata;
        if (!port || this.connecting) return;
        this.connecting = true;
        try {
            this.emit('firmata-upload-progress', 0);
            const [{ uploadFirmware }, { default: firmware }] = await Promise.all([
                import('./FirmwareUploader.mjs'),
                import('./firmware/StandardFirmata.hex?raw')
            ]);
            await uploadFirmware(port, firmware, progress => this.emit('firmata-upload-progress', progress));
            await this.openPort(port);
        } catch (error) {
            console.error(error);
            this.portWithoutFirmata = port;
            this.emit('firmata-upload-error');
        } finally {
            this.connecting = false;
        }
    }

    async openPort(port) {
        this.portWithoutFirmata = null;
        this.emit('board-searching');
        await this.close();
        let client = new FirmataClient();
        this.client = client;
        try {
            await client.connect(port);
            this.isI2C = false;
            await client.i2cConfig();
            try {
                const [id] = await client.i2cReadOnce(LIS3DH, 0x0F, 1, 2000);
                this.isI2C = id === 0x33;
            } catch (error) {
                if (error.name !== 'TimeoutError') throw error;
                // Low light can hold A5 low on the analog board. Reopen once,
                // using the permission granted for this same port.
                await client.disconnect();
                client = new FirmataClient();
                this.client = client;
                await client.connect(port);
            }
            if (this.isI2C) {
                await client.i2cWrite(LIS3DH, 0x20, [0x57]);
            } else {
                await client._send([FirmataClient.SYSTEM_RESET]);
            }
            this.lastPort = port;
            this.board = this.createBoardInterface(client);
            this.rgbActivated = false;
            this.greenPWM = false;
            client.onDisconnect = () => this.handleDisconnect(client);
            this.emit('echidna-board-type', this.isI2C ? 'black-i2c' : 'black');
            this.emit('new-board-connected');
            this.emit('board-connected');
        } catch (error) {
            await this.close().catch(console.error);
            if (error.name === 'TimeoutError') this.portWithoutFirmata = port;
            throw error;
        }
    }

    async handleDisconnect(client) {
        if (client !== this.client) return;
        // Notify first: closing a lost port can take long or never finish.
        const closing = this.close();
        this.emit('board-disconnected');
        await closing.catch(console.error);
    }

    close() {
        if (this.closing) return this.closing;
        this.board = null;
        const client = this.client;
        this.client = null;
        if (!client) return;
        let timer;
        const timeout = new Promise(resolve => { timer = setTimeout(resolve, CLOSE_TIMEOUT_MS); });
        this.closing = Promise.race([client.disconnect(), timeout]).finally(() => {
            clearTimeout(timer);
            this.closing = null;
        });
        return this.closing;
    }

    createBoardInterface(client) {
        const modes = new Map();
        const analog = new Map();
        const digital = new Map();
        let accelerometer;
        let polling = false;
        const enqueue = operation => {
            if (client.connected) operation().catch(error => {
                console.error(error);
                void this.handleDisconnect(client);
            });
        };
        client.onAnalogMessage = (channel, value) => {
            for (const callback of analog.get(channel) ?? []) callback(value);
        };
        const digitalValues = new Map();
        client.onDigitalMessage = port => {
            for (const [pin, callbacks] of digital) {
                if (pin >> 3 !== port || modes.get(pin) !== FirmataClient.INPUT) continue;
                const value = client.getDigitalPin(pin);
                digitalValues.set(pin, value);
                for (const callback of callbacks) callback(value);
            }
        };
        const subscribe = (subscriptions, pin, callback, enable) => {
            if (!subscriptions.has(pin)) {
                subscriptions.set(pin, []);
                enqueue(enable);
            }
            subscriptions.get(pin).push(callback);
        };
        const setMode = (pin, mode) => {
            if (modes.get(pin) === mode) return;
            modes.set(pin, mode);
            digitalValues.delete(pin);
            enqueue(() => client.setPinMode(pin, mode));
        };
        return {
            isReady: true,
            LOW: 0,
            HIGH: 1,
            MODES: { INPUT: 0, OUTPUT: 1, ANALOG: 2, PWM: 3, SERVO: 4 },
            pins: Array(22).fill(true),
            pinMode: (pin, mode) => {
                if (mode === FirmataClient.ANALOG) {
                    if (this.isI2C && [4, 5].includes(Number(pin))) return;
                    setMode(Number(pin) + 14, mode);
                } else {
                    setMode(Number(pin), mode);
                }
            },
            analogRead: (pin, cb) => {
                if (this.isI2C && [4, 5].includes(Number(pin))) return;
                subscribe(analog, Number(pin), cb, () => client.reportAnalog(Number(pin), true));
            },
            digitalRead: (pin, cb) => {
                const number = Number(pin);
                const port = number >> 3;
                subscribe(digital, number, cb, () => client.reportDigital(port, true));
                if (digitalValues.has(number)) cb(digitalValues.get(number));
            },
            digitalWrite: (pin, value) => enqueue(() => client.digitalWrite(Number(pin), value)),
            analogWrite: (pin, value) => enqueue(() => client.analogWrite(Number(pin), value)),
            servoConfig: (pin, min, max) => {
                enqueue(() => client.servoConfig(Number(pin), min, max));
                modes.set(Number(pin), 4);
                digitalValues.delete(Number(pin));
            },
            servoWrite: (pin, angle) => enqueue(() => client.analogWrite(Number(pin), angle)),
            i2cRead: (address, register, length, callback) => {
                accelerometer = callback;
                if (!polling) void poll(address, register, length);
            }
        };

        async function poll(address, register, length) {
            polling = true;
            while (client.connected) {
                try {
                    const bytes = await client.i2cReadOnce(address, register, length);
                    if (bytes.length === length) accelerometer(bytes);
                } catch (error) {
                    if (client.connected) console.error(error);
                }
                await new Promise(resolve => setTimeout(resolve, 20));
            }
        }
    }
}
