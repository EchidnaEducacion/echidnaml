import { describe, it, expect, vi } from 'vitest';

const { state } = require('../../main/state');
const { sendToRenderer, confirmAndQuit, showWebServerErrorAndQuit } = require('../../main/utils');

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

    describe('showWebServerErrorAndQuit', () => {
        const mockDeps = () => ({
            dialog: { showMessageBox: vi.fn().mockResolvedValue({ response: 0 }) },
            app: { quit: vi.fn() }
        });

        it('should say the port is in use and quit after the user accepts', async () => {
            const deps = mockDeps();
            const err = Object.assign(new Error('listen EADDRINUSE'), { code: 'EADDRINUSE' });

            await showWebServerErrorAndQuit(err, 12653, deps);

            const options = deps.dialog.showMessageBox.mock.calls[0][0];
            expect(options.type).toBe('error');
            expect(options.detail).toContain('puerto 12653');
            expect(deps.app.quit).toHaveBeenCalled();
            expect(deps.dialog.showMessageBox.mock.invocationCallOrder[0])
                .toBeLessThan(deps.app.quit.mock.invocationCallOrder[0]);
        });

        it('should show the error message for other errors', async () => {
            const deps = mockDeps();
            const err = Object.assign(new Error('listen EACCES'), { code: 'EACCES' });

            await showWebServerErrorAndQuit(err, 12653, deps);

            expect(deps.dialog.showMessageBox.mock.calls[0][0].detail).toContain('listen EACCES');
            expect(deps.app.quit).toHaveBeenCalled();
        });

        it('should close the splash so that it does not hide the dialog', async () => {
            const close = vi.fn();
            state.splashWindow = { isDestroyed: () => false, close };

            await showWebServerErrorAndQuit(new Error('x'), 12653, mockDeps());

            expect(close).toHaveBeenCalled();
            expect(state.splashWindow).toBeNull();
        });

        it('should quit without the main window asking for confirmation', async () => {
            const removeAllListeners = vi.fn();
            state.mainWindow = { isDestroyed: () => false, removeAllListeners };

            await showWebServerErrorAndQuit(new Error('x'), 12653, mockDeps());

            expect(removeAllListeners).toHaveBeenCalledWith('close');
            state.mainWindow = null;
        });
    });
});
