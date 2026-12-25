import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseIntelHex, uploadFirmware } from '../../gui/src/hardware/FirmwareUploader.mjs';
import { WebSerialBoardAdapter } from '../../gui/src/hardware/WebSerialBoardAdapter.mjs';
import { boardWithBootloader } from './fake-bootloader.js';

const hex = readFileSync(new URL('../../gui/src/hardware/firmware/StandardFirmata.hex', import.meta.url), 'utf8');
const program = parseIntelHex(hex);

async function run(promise) {
    const result = promise.then(() => null, error => error);
    await vi.advanceTimersByTimeAsync(60000);
    return result;
}

function record(address, data, type = 0) {
    const bytes = [data.length, address >> 8, address & 0xFF, type, ...data];
    bytes.push(-bytes.reduce((sum, byte) => sum + byte, 0) & 0xFF);
    return `:${bytes.map(byte => byte.toString(16).padStart(2, '0')).join('')}\n`;
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('parseIntelHex', () => {
    it('reads the bundled Firmata without reaching the bootloader', () => {
        expect(program.length).toBe(13184);
        expect([...program.slice(0, 2)]).toEqual([0x0C, 0x94]);
        expect(new TextDecoder('latin1').decode(program)).toContain('StandardFirmata.ino');
    });

    it('rejects corrupt, incomplete and oversized files', () => {
        const end = record(0, [], 1);
        expect(() => parseIntelHex(hex.replace(':10', ':11'))).toThrow('Corrupt');
        expect(() => parseIntelHex(record(0, [1]))).toThrow('Incomplete');
        expect(() => parseIntelHex('<!DOCTYPE html>')).toThrow('Invalid');
        expect(() => parseIntelHex(record(0x6FFF, [1, 2]) + end)).toThrow('bootloader');
        expect(parseIntelHex(record(0x6FFF, [1]) + end).length).toBe(0x7000);
    });
});

describe('uploadFirmware', () => {
    it('writes and verifies the program and leaves the port closed', async () => {
        const board = boardWithBootloader();
        const progress = [];
        expect(await run(uploadFirmware(board.port, hex, value => progress.push(value)))).toBeNull();
        expect(board.baudRates).toEqual([115200]);
        expect(board.flash.slice(0, program.length)).toEqual(program);
        expect(board.flash.slice(program.length).every(byte => byte === 0xFF)).toBe(true);
        expect(board.openPorts).toBe(0);
        expect(progress).toEqual([...progress].sort((a, b) => a - b));
        expect(progress.at(-1)).toBe(1);
    });

    it('falls back to the speed of the old Nano bootloader', async () => {
        const board = boardWithBootloader({ baudRate: 57600 });
        expect(await run(uploadFirmware(board.port, hex))).toBeNull();
        expect(board.baudRates).toEqual([115200, 57600]);
        expect(board.flash.slice(0, program.length)).toEqual(program);
    });

    it('does not write to another chip', async () => {
        const board = boardWithBootloader({ signature: [0x1E, 0x94, 0x06] });
        expect((await run(uploadFirmware(board.port, hex))).message).toContain('ATmega328P');
        expect(board.writtenPages).toEqual([]);
        expect(board.openPorts).toBe(0);
    });

    it('gives up when no bootloader responds', async () => {
        const board = boardWithBootloader({ baudRate: 9600 });
        expect((await run(uploadFirmware(board.port, hex))).message).toBe('Bootloader not found');
        expect(board.baudRates).toEqual([115200, 57600, 115200, 57600]);
        expect(board.openPorts).toBe(0);
    });

    it('detects a wrong byte when reading the program back', async () => {
        const board = boardWithBootloader({ corruptAt: 0x1234 });
        expect((await run(uploadFirmware(board.port, hex))).message).toBe('Verification failed at 0x1200');
        expect(board.openPorts).toBe(0);
    });
});

describe('WebSerialBoardAdapter.uploadFirmata', () => {
    async function boardWithoutFirmata(options) {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const board = boardWithBootloader(options);
        const serial = new EventTarget();
        serial.requestPort = vi.fn(async () => board.port);
        const events = vi.fn();
        const adapter = new WebSerialBoardAdapter(serial, events);
        await run(adapter.selectPort());
        expect(events).toHaveBeenLastCalledWith('firmata-not-found');
        events.mockClear();
        return { board, serial, adapter, events, names: () => events.mock.calls.map(([name]) => name) };
    }

    // The dynamic imports do not depend on the fake timers.
    async function upload(adapter) {
        const uploading = adapter.uploadFirmata();
        await vi.dynamicImportSettled();
        await run(uploading);
    }

    it('installs Firmata and connects without asking for the port again', async () => {
        const { board, serial, adapter, names } = await boardWithoutFirmata();
        await upload(adapter);
        expect(names()).toContain('board-connected');
        expect(names()).not.toContain('firmata-upload-error');
        expect(serial.requestPort).toHaveBeenCalledOnce();
        expect(adapter.board.isReady).toBe(true);

        board.writtenPages.length = 0;
        await upload(adapter);
        expect(board.writtenPages).toEqual([]);
        await adapter.close();
    });

    it('can be repeated after losing the board halfway', async () => {
        const { board, adapter, events, names } = await boardWithoutFirmata({ dieAtPage: 40 });
        await upload(adapter);
        expect(events).toHaveBeenLastCalledWith('firmata-upload-error');
        expect(board.openPorts).toBe(0);
        expect(adapter.connecting).toBe(false);

        board.dieAtPage = undefined;
        await upload(adapter);
        expect(names()).toContain('board-connected');
        expect(board.flash.slice(0, program.length)).toEqual(program);
        await adapter.close();
    });
});
