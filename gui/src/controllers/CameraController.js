/**
 * Controller to manage camera selection and propagation to iframes.
 */
export class CameraController {
    constructor(host) {
        this.host = host;
        host.addController(this);

        this.selectedId = window.localStorage.getItem('selectedCameraId') || '';
        this.selectedLabel = window.localStorage.getItem('selectedCameraLabel') || '';
        this.shouldShowSelector = false;
    }

    applySelection(camera) {
        const deviceId = camera?.deviceId || '';
        const label = camera?.label || '';
        this.selectedId = deviceId;
        this.selectedLabel = label;

        window.localStorage.setItem('selectedCameraId', deviceId);
        window.localStorage.setItem('selectedCameraLabel', label);

        if (window.electron?.send) {
            window.electron.send('camera-selected', { deviceId, label });
        }

        this.propagate();
    }

    propagate() {
        const message = {
            type: 'echidna-camera-selected',
            deviceId: this.selectedId,
            label: this.selectedLabel
        };

        ['iEchidnaBlocks', 'iEditor'].forEach(id => {
            const frame = this.host.querySelector(`#${id}`);
            const isReady = id === 'iEchidnaBlocks' ? this.host.scratchIframeReady : this.host.editorIframeReady;
            if (isReady && frame?.contentWindow) {
                frame.contentWindow.postMessage(message, '*');
            }
        });
    }
}
