/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CameraController } from '../../gui/src/controllers/CameraController';

describe('CameraController', () => {
    let host;
    let controller;

    beforeEach(() => {
        // Setup environment
        host = {
            addController: vi.fn(),
            requestUpdate: vi.fn(),
            querySelector: vi.fn(),
            scratchIframeReady: true,
            editorIframeReady: true
        };

        // Mock window.localStorage
        const storage = {};
        global.window = {
            localStorage: {
                getItem: vi.fn(key => storage[key] || null),
                setItem: vi.fn((key, value) => { storage[key] = value; })
            },
            electron: {
                send: vi.fn()
            }
        };

        controller = new CameraController(host);
    });

    it('should initialize with values from localStorage', () => {
        window.localStorage.setItem('selectedCameraId', 'cam123');
        window.localStorage.setItem('selectedCameraLabel', 'Test Camera');

        const newController = new CameraController(host);
        expect(newController.selectedId).toBe('cam123');
        expect(newController.selectedLabel).toBe('Test Camera');
    });

    it('should apply selection and persist it', () => {
        const camera = { deviceId: 'new-cam', label: 'New Cam' };
        controller.applySelection(camera);

        expect(controller.selectedId).toBe('new-cam');
        expect(controller.selectedLabel).toBe('New Cam');
        expect(window.localStorage.setItem).toHaveBeenCalledWith('selectedCameraId', 'new-cam');
        expect(window.electron.send).toHaveBeenCalledWith('camera-selected', camera);
    });

    it('should propagate selection to iframes', () => {
        const mockIframe = {
            contentWindow: {
                postMessage: vi.fn()
            }
        };
        host.querySelector.mockReturnValue(mockIframe);

        controller.selectedId = 'active-cam';
        controller.propagate();

        expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledTimes(2);
        expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
            expect.objectContaining({
                type: 'echidna-camera-selected',
                deviceId: 'active-cam'
            }),
            '*'
        );
    });
});
