import { describe, it, expect, vi, beforeEach } from 'vitest';
import EventEmitter from 'events';

const { state } = require('../../main/state');
const { wireIpcHandlers } = require('../../main/IpcHandlers');
const { startEchidnaLink } = require('../../main/BoardManager');

describe('EchidnaML Complete Integration (DI Only)', () => {
    let mockIpcMain;
    let mockEchidnaLink;
    let mockUtils;
    let mockUploader;
    let mockNotification;

    beforeEach(() => {
        vi.clearAllMocks();
        mockIpcMain = new EventEmitter();
        mockEchidnaLink = {
            startBoard: vi.fn(),
            getPorts: vi.fn().mockResolvedValue([]),
            startWebSocket: vi.fn().mockReturnValue({}),
        };
        mockUtils = {
            sendToRenderer: vi.fn(),
            confirmAndQuit: vi.fn().mockResolvedValue(),
        };
        mockUploader = {
            uploadFirmata: vi.fn().mockResolvedValue(),
        };
        mockNotification = vi.fn().mockImplementation(() => ({ show: vi.fn() }));

        state.board = null;
        state.activePort = '';
        state.echidnaLinkOnByPort = {};
        state.changingPort = false;
        state.wsServer = { emit: vi.fn(), on: vi.fn() };

        // 1. Wire IPC Handlers with DI
        wireIpcHandlers({
            ipcMain: mockIpcMain,
            uploadFirmata: mockUploader.uploadFirmata,
            confirmAndQuit: mockUtils.confirmAndQuit,
            state: state
            // changePort and createHelpWindow will use real ones but they depend on state/bridge which we control
        });
    });

    describe('IPC Flows', () => {
        it('should update locale when received from renderer', () => {
            mockIpcMain.emit('locale-changed', {}, 'es_MX');
            expect(state.currentLocale).toBe('es_MX');
        });

        it('should trigger upload sequence', async () => {
            mockIpcMain.emit('upload-firmata');
            expect(mockUploader.uploadFirmata).toHaveBeenCalled();
        });
    });

    describe('Hardware Flows (BoardManager)', () => {
        it('should handle successful board connection', async () => {
            const mockEmitter = new EventEmitter();
            const mockBoardInstance = {
                init: vi.fn(),
                eventEmitter: mockEmitter,
                board: { transport: { settings: { path: '/dev/ttyDI_OK' } } }
            };

            mockEchidnaLink.startBoard.mockResolvedValue({
                portPath: '/dev/ttyDI_OK',
                board: mockBoardInstance
            });

            // Call startEchidnaLink with DI overrides
            await startEchidnaLink('/dev/ttyDI_OK', {
                echidnalink: mockEchidnaLink,
                sendToRenderer: mockUtils.sendToRenderer,
                state: state,
                Notification: mockNotification
            });

            mockEmitter.emit('board-ready', 'echidna');

            expect(state.activePort).toBe('/dev/ttyDI_OK');
            expect(state.echidnaLinkOnByPort['/dev/ttyDI_OK']).toBe(true);
            expect(mockUtils.sendToRenderer).toHaveBeenCalledWith('board-connected');
        });

        it('should handle board disconnection with notification', async () => {
            const mockEmitter = new EventEmitter();
            const mockBoardInstance = {
                init: vi.fn(),
                eventEmitter: mockEmitter,
                board: { transport: { settings: { path: '/dev/ttyDI_DISC' } } }
            };

            mockEchidnaLink.startBoard.mockResolvedValue({
                portPath: '/dev/ttyDI_DISC',
                board: mockBoardInstance
            });

            await startEchidnaLink('/dev/ttyDI_DISC', {
                echidnalink: mockEchidnaLink,
                sendToRenderer: mockUtils.sendToRenderer,
                state: state,
                Notification: mockNotification
            });

            mockEmitter.emit('board-closed');

            expect(state.echidnaLinkOnByPort['/dev/ttyDI_DISC']).toBe(false);
            expect(mockUtils.sendToRenderer).toHaveBeenCalledWith('board-disconnected');
            // Notificaciones de Electron desactivadas - la información se muestra en ventanas modales
            // expect(mockNotification).toHaveBeenCalled();
        });

        it('does not search ports when the board closes because the app is quitting', async () => {
            const mockEmitter = new EventEmitter();
            mockEchidnaLink.startBoard.mockResolvedValue({
                portPath: '/dev/ttyDI_QUIT',
                board: { init: vi.fn(), eventEmitter: mockEmitter, board: { transport: { settings: { path: '/dev/ttyDI_QUIT' } } } }
            });
            await startEchidnaLink('/dev/ttyDI_QUIT', {
                echidnalink: mockEchidnaLink,
                sendToRenderer: mockUtils.sendToRenderer,
                state: state,
                Notification: mockNotification
            });

            state.quitting = true;
            try {
                mockEmitter.emit('board-closed');
            } finally {
                state.quitting = false;
            }

            expect(mockEchidnaLink.getPorts).not.toHaveBeenCalled();
            expect(mockUtils.sendToRenderer).not.toHaveBeenCalledWith('board-disconnected');
        });
    });
});
