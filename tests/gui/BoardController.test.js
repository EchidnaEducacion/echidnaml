/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BoardController } from '../../gui/src/controllers/BoardController';

describe('BoardController', () => {
    let host;
    let controller;
    let electronHandlers = {};

    beforeEach(() => {
        host = {
            addController: vi.fn(),
            requestUpdate: vi.fn(),
            notificationEchidnaConnectingVisible: 1
        };

        // Reset handlers
        electronHandlers = {};

        global.window = {
            localStorage: {
                getItem: vi.fn(() => ''),
                setItem: vi.fn()
            },
            electron: {
                send: vi.fn(),
                receive: vi.fn((channel, cb) => {
                    electronHandlers[channel] = cb;
                })
            }
        };

        controller = new BoardController(host);
        controller.hostConnected(); // Trigger listener registration
    });

    it('should register IPC listeners on connection', () => {
        expect(window.electron.receive).toHaveBeenCalledWith('board-searching', expect.any(Function));
        expect(window.electron.receive).toHaveBeenCalledWith('board-connected', expect.any(Function));
    });

    it('should update status when board-searching is received', () => {
        electronHandlers['board-searching']();
        expect(controller.status).toBe('searching');
        expect(controller.searching).toBe(true);
        expect(controller.notificationEchidnaConnectingVisible).toBe(0);
        expect(host.requestUpdate).toHaveBeenCalled();
    });

    it('should update status when board-connected is received', () => {
        electronHandlers['board-connected']();

        expect(controller.status).toBe('connected');
        expect(controller.searching).toBe(false);
        expect(controller.connecting).toBe(false);
    });

    it('should update activePort when echidnalink-active-port is received', () => {
        electronHandlers['echidnalink-active-port']('/dev/ttyUSB0');
        expect(controller.activePort).toBe('/dev/ttyUSB0');
        expect(window.localStorage.setItem).toHaveBeenCalledWith('activePort', '/dev/ttyUSB0');
    });

    it('should show modal when board-not-found is received', () => {
        electronHandlers['board-not-found']();
        expect(controller.echidnaNotFoundVisible).toBe(1);
        expect(controller.status).toBe('not-found');
    });

    it('should show the Firmata modal when firmata-not-found is received', () => {
        electronHandlers['firmata-not-found']();
        expect(controller.firmataNotFoundVisible).toBe(1);
        expect(controller.status).toBe('no-firmata');
        expect(controller.activePort).toBe('');
    });

    it('should not listen for Firmata uploads', () => {
        expect(electronHandlers).not.toHaveProperty('firmata-upload-success');
        expect(electronHandlers).not.toHaveProperty('firmata-upload-error');
    });

    it('should send change-port message', () => {
        controller.confirmPortChange('/dev/new');
        expect(window.electron.send).toHaveBeenCalledWith('change-port', '/dev/new');
    });
});
