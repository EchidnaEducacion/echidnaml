import { afterEach, describe, expect, it, vi } from 'vitest';

const { state } = require('../../main/state');
const { closeCurrentBoard } = require('../../main/BoardManager');

function boardWithPort(closeError = null) {
    let finish;
    const serialport = { isOpen: true, close: vi.fn(callback => { finish = () => callback(closeError); }) };
    return { board: { serialport }, serialport, finish: () => finish() };
}

describe('closeCurrentBoard', () => {
    afterEach(() => { state.board = null; });

    it('resolves only when the native close has finished', async () => {
        const { board, serialport, finish } = boardWithPort();
        state.board = board;
        let closed = false;
        const closing = closeCurrentBoard().then(() => { closed = true; });

        expect(serialport.close).toHaveBeenCalledOnce();
        expect(state.board).toBeNull();
        await Promise.resolve();
        expect(closed).toBe(false);

        finish();
        await closing;
        expect(closed).toBe(true);
    });

    it('resolves when closing fails', async () => {
        const { board, finish } = boardWithPort(new Error('busy'));
        state.board = board;
        const closing = closeCurrentBoard();
        finish();
        await expect(closing).resolves.toBeUndefined();
    });

    it('resolves at once without an open port', async () => {
        await expect(closeCurrentBoard()).resolves.toBeUndefined();
        state.board = { serialport: { isOpen: false, close: vi.fn() } };
        await expect(closeCurrentBoard()).resolves.toBeUndefined();
        expect(state.board.serialport.close).not.toHaveBeenCalled();
    });
});
