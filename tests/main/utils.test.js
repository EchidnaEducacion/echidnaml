import { describe, it, expect, vi } from 'vitest';

const { state } = require('../../main/state');
const { sendToRenderer, confirmAndQuit } = require('../../main/utils');

describe('Utils', () => {
    describe('sendToRenderer', () => {
        it('should send message if mainWindow exists', () => {
            const mockSend = vi.fn();
            state.mainWindow = {
                isDestroyed: () => false,
                webContents: {
                    send: mockSend
                }
            };

            sendToRenderer('test-channel', 'data');
            expect(mockSend).toHaveBeenCalledWith('test-channel', 'data');

            state.mainWindow = null;
        });
    });

    describe('confirmAndQuit', () => {
        it('should quit if confirmed', async () => {
            const mockDeps = {
                dialog: { showMessageBox: vi.fn().mockResolvedValue({ response: 1 }) },
                app: { quit: vi.fn() }
            };
            const mockWin = {
                isDestroyed: () => false,
                removeAllListeners: vi.fn()
            };

            await confirmAndQuit(mockWin, mockDeps);

            expect(mockDeps.app.quit).toHaveBeenCalled();
            expect(mockWin.removeAllListeners).toHaveBeenCalledWith('close');
        });

        it('should not quit if cancelled', async () => {
            const mockDeps = {
                dialog: { showMessageBox: vi.fn().mockResolvedValue({ response: 0 }) },
                app: { quit: vi.fn() }
            };

            await confirmAndQuit({}, mockDeps);

            expect(mockDeps.app.quit).not.toHaveBeenCalled();
        });
    });
});
