import { createBoardSession } from './board-session.mjs';

const filters = [
    { usbVendorId: 0x2341, usbProductId: 0x0043 },
    { usbVendorId: 0x1a86, usbProductId: 0x7523 }
];

export class WebSerialBoardAdapter {
    constructor(serial, emit) {
        this.serial = serial;
        this.emit = emit;
        this.session = createBoardSession({
            serial,
            publish: (event, value) => this.publish(event, value)
        });
        serial?.addEventListener('connect', event => {
            if (event.target === this.lastPort) void this.open(event.target);
        });
    }

    get board() {
        return this.session.board;
    }

    dispatch(event, data) {
        this.session.command(event, data ?? {});
    }

    async selectPort() {
        if (!this.serial || this.connecting) return;
        this.connecting = true;
        try {
            const port = await this.serial.requestPort({ filters });
            await this.openPort(port);
        } catch (error) {
            if (error.name !== 'NotFoundError') {
                console.error(error);
                this.emit('board-not-found');
            }
        } finally {
            this.connecting = false;
        }
    }

    async open(port) {
        if (this.connecting) return;
        this.connecting = true;
        try {
            await this.openPort(port);
        } finally {
            this.connecting = false;
        }
    }

    async openPort(port) {
        if (!port) return;
        this.selectedPort = port;
        const ready = new Promise(resolve => { this.finishOpening = resolve; });
        try {
            await this.session.connect(port);
            await ready;
        } finally {
            this.finishOpening = null;
        }
    }

    async close() {
        await this.session.disconnect();
        this.finishOpening?.();
    }

    publish(event, value) {
        switch (event) {
            case 'change-port':
                void this.session.retryBlocked();
                return;
            case 'board-connected':
                this.lastPort = this.selectedPort;
                this.emit('new-board-connected');
                this.finishOpening?.();
                break;
            case 'board-not-found':
            case 'firmata-not-found':
            case 'board-disconnected':
                this.finishOpening?.();
                break;
            case 'board-ready':
            case 'board-closed':
            case 'firmata-not-detected':
            case 'new-board-connected':
                return;
        }
        if (value === undefined) this.emit(event);
        else this.emit(event, value);
    }
}
