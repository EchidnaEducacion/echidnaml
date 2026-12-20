import { afterEach, describe, expect, it, vi } from 'vitest';
import { WebSerialBoardAdapter } from '../../gui/src/hardware/WebSerialBoardAdapter.mjs';

function serialDevice({ identity = 0x33, firmata = true } = {}) {
    const packets = [];
    let incoming;
    let attempts = 0;
    const port = {
        open: vi.fn(async () => {
            attempts++;
            port.readable = new ReadableStream({ start: controller => { incoming = controller; } });
            port.writable = new WritableStream({
                write(data) {
                    const bytes = [...data];
                    packets.push(bytes);
                    if (bytes[0] === 0xF9 && firmata) {
                        incoming.enqueue(Uint8Array.of(0xF9, 2));
                        incoming.enqueue(Uint8Array.of(5));
                    }
                    if (bytes[1] === 0x76 && bytes[4] === 0x0F && identity !== null) {
                        incoming.enqueue(Uint8Array.of(0xF0, 0x77, 0x18, 0, 0x0F, 0, identity, 0, 0xF7));
                    }
                }
            });
        }),
        close: vi.fn(async () => {
            expect(port.readable.locked).toBe(false);
            expect(port.writable.locked).toBe(false);
        })
    };
    const serial = new EventTarget();
    serial.requestPort = vi.fn(async () => port);
    return {
        serial, port, packets,
        get attempts() { return attempts; },
        receive: (...bytes) => incoming.enqueue(Uint8Array.from(bytes)),
        unplug: () => incoming.error(new Error('Device lost'))
    };
}

afterEach(() => vi.useRealTimers());

describe('WebSerialBoardAdapter', () => {
    it('reuses port permission, detects LIS3DH and preserves Scratch data and servo packets', async () => {
        vi.useFakeTimers();
        const device = serialDevice();
        const events = vi.fn();
        const adapter = new WebSerialBoardAdapter(device.serial, events);
        const connection = adapter.selectPort();
        await vi.advanceTimersByTimeAsync(3000);
        await connection;
        expect(events).toHaveBeenCalledWith('echidna-board-type', 'black-i2c');
        expect(device.packets).toContainEqual([0xF0, 0x76, 0x18, 0, 0x20, 0, 0x57, 0, 0xF7]);

        adapter.dispatch('read-temperature');
        adapter.dispatch('read-button', { button: 'sr' });
        adapter.dispatch('servorun', { pin: 'a2', speed: 50, direction: 'horario' });
        await vi.advanceTimersByTimeAsync(0);
        device.receive(0xE6, 100, 0, 0x90, 4, 0);
        await vi.advanceTimersByTimeAsync(0);
        expect(events).toHaveBeenCalledWith('temperature', '-3.42');
        expect(events).toHaveBeenCalledWith('button-sr', 1);
        expect(device.packets).toContainEqual([0xF0, 0x6F, 16, 7, 1, 0xF7]);

        device.unplug();
        await vi.advanceTimersByTimeAsync(0);
        expect(events).toHaveBeenCalledWith('board-disconnected');
        expect(device.port.close).toHaveBeenCalledOnce();
        expect(adapter.board).toBeNull();
    });

    it('reports the active port disconnect before stream cleanup completes', async () => {
        vi.useFakeTimers();
        const device = serialDevice();
        const events = vi.fn();
        const adapter = new WebSerialBoardAdapter(device.serial, events);
        const connection = adapter.selectPort();
        await vi.advanceTimersByTimeAsync(0);
        await connection;

        let finishClose;
        device.port.close.mockImplementationOnce(() => new Promise(resolve => { finishClose = resolve; }));
        const notifyDisconnect = port => {
            const event = new Event('disconnect');
            Object.defineProperty(event, 'target', { value: port });
            device.serial.dispatchEvent(event);
        };
        notifyDisconnect({});
        expect(events).not.toHaveBeenCalledWith('board-disconnected');

        notifyDisconnect(device.port);
        await vi.advanceTimersByTimeAsync(0);
        expect(events).toHaveBeenCalledWith('board-disconnected');
        expect(adapter.board).toBeNull();

        notifyDisconnect(device.port);
        finishClose();
        await adapter.close();
        expect(events.mock.calls.filter(([event]) => event === 'board-disconnected')).toHaveLength(1);
    });

    it('detects an absent authorized port without a disconnect event and opens a new port', async () => {
        vi.useFakeTimers();
        const device = serialDevice();
        const replacement = serialDevice();
        device.serial.getPorts = vi.fn().mockResolvedValue([device.port]);
        const events = vi.fn();
        const adapter = new WebSerialBoardAdapter(device.serial, events);
        const firstConnection = adapter.selectPort();
        await vi.advanceTimersByTimeAsync(0);
        await firstConnection;

        let finishClose;
        device.port.close.mockImplementationOnce(() => new Promise(resolve => { finishClose = resolve; }));
        device.serial.getPorts.mockResolvedValue([]);
        await vi.advanceTimersByTimeAsync(2000);
        expect(events).toHaveBeenCalledWith('board-disconnected');

        device.serial.getPorts.mockResolvedValue([replacement.port]);
        device.serial.requestPort.mockResolvedValueOnce(replacement.port);
        const secondConnection = adapter.selectPort();
        await vi.advanceTimersByTimeAsync(0);
        expect(replacement.port.open).toHaveBeenCalledOnce();
        await secondConnection;
        expect(events.mock.calls.filter(([event]) => event === 'board-connected')).toHaveLength(2);

        finishClose();
        await adapter.close();
    });

    it('initializes additional digital subscribers from a received report', async () => {
        vi.useFakeTimers();
        const device = serialDevice();
        const events = vi.fn();
        const adapter = new WebSerialBoardAdapter(device.serial, events);
        const connection = adapter.selectPort();
        await vi.advanceTimersByTimeAsync(3000);
        await connection;

        adapter.dispatch('read-button', { button: 'sr' });
        adapter.dispatch('read-mkmk', { pin: 'i6' });
        expect(events).not.toHaveBeenCalledWith('mkmk-input-i6', expect.anything());

        device.receive(0x90, 4, 0);
        await vi.advanceTimersByTimeAsync(0);
        expect(events).toHaveBeenCalledWith('button-sr', 1);
        expect(events).toHaveBeenCalledWith('mkmk-input-i6', true);

        adapter.dispatch('digital-input', { pin: 'd2' });
        expect(events).toHaveBeenCalledWith('digital-input-d2', 1);
        await adapter.close();
    });

    it('reopens the same port once after an A5 timeout and uses analog light and temperature', async () => {
        vi.useFakeTimers();
        const device = serialDevice({ identity: null });
        const events = vi.fn();
        const adapter = new WebSerialBoardAdapter(device.serial, events);
        const connection = adapter.selectPort();
        await vi.advanceTimersByTimeAsync(8000);
        await connection;
        expect(device.attempts).toBe(2);
        expect(device.serial.requestPort).toHaveBeenCalledOnce();
        expect(device.packets.filter(packet => packet[1] === 0x76)).toHaveLength(1);
        expect(events).toHaveBeenCalledWith('echidna-board-type', 'black');
        adapter.dispatch('read-light');
        adapter.dispatch('read-temperature');
        await vi.advanceTimersByTimeAsync(0);
        device.receive(0xE5, 127, 7, 0xE6, 100, 0);
        await vi.advanceTimersByTimeAsync(0);
        expect(events).toHaveBeenCalledWith('light', 1023);
        expect(events).toHaveBeenCalledWith('temperature', '46.58');
        await adapter.close();
    });

    it('reports absent Firmata and releases the port after the handshake timeout', async () => {
        vi.useFakeTimers();
        const device = serialDevice({ firmata: false });
        const events = vi.fn();
        const adapter = new WebSerialBoardAdapter(device.serial, events);
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            const connection = adapter.selectPort();
            await vi.advanceTimersByTimeAsync(10000);
            await connection;
            expect(events).toHaveBeenCalledWith('firmata-not-found');
            expect(device.port.close).toHaveBeenCalledOnce();
        } finally {
            error.mockRestore();
        }
    });
});
