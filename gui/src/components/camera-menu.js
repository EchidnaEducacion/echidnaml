import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';

export class CameraMenu extends LitElement {

    static properties = {
        cameras: { type: Array },
        loading: { type: Boolean },
        selectedDeviceId: { type: String },
        shouldShowSelector: { type: Boolean }
    }

    constructor() {
        super();
        this.cameras = [];
        this.loading = false;
        this.selectedDeviceId = (typeof window !== 'undefined' && window.localStorage)
            ? window.localStorage.getItem('selectedCameraId') || ''
            : '';
        this.shouldShowSelector = false;
        this._deviceChangeHandler = null;
        this._requestedPermission = false;
        updateWhenLocaleChanges(this);
    }

    connectedCallback() {
        super.connectedCallback();
        this.refreshCameras();

        if (navigator.mediaDevices?.addEventListener) {
            this._deviceChangeHandler = () => this.refreshCameras();
            navigator.mediaDevices.addEventListener('devicechange', this._deviceChangeHandler);
        }
    }

    disconnectedCallback() {
        if (navigator.mediaDevices?.removeEventListener && this._deviceChangeHandler) {
            navigator.mediaDevices.removeEventListener('devicechange', this._deviceChangeHandler);
        }
        super.disconnectedCallback();
    }

    async refreshCameras() {
        if (!navigator.mediaDevices?.enumerateDevices) {
            this.cameras = [];
            return;
        }

        this.loading = true;
        try {
            let devices = await navigator.mediaDevices.enumerateDevices();

            // If labels are empty, request a lightweight permission to reveal them.
            const labelsMissing = devices.some(d => d.kind === 'videoinput' && !d.label);
            if (labelsMissing && navigator.mediaDevices.getUserMedia && !this._requestedPermission) {
                this._requestedPermission = true;
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                    stream.getTracks().forEach(track => track.stop());
                    devices = await navigator.mediaDevices.enumerateDevices();
                } catch (_) {
                    // Ignore permission errors; we will still show the devices without labels.
                }
            }

            this.cameras = devices
                .filter(device => device.kind === 'videoinput')
                .map((device, index) => ({
                    deviceId: device.deviceId,
                    label: device.label || `${msg('Camera')} ${index + 1}`
                }));

            const hasCurrentSelection = this.selectedDeviceId &&
                this.cameras.some(cam => cam.deviceId === this.selectedDeviceId);

            if (!hasCurrentSelection && this.cameras.length > 0) {
                this.selectCamera(this.cameras[0]);
            }

            // Only show selector when there are 2 or more cameras
            const newShouldShow = this.cameras.length >= 2;
            if (this.shouldShowSelector !== newShouldShow) {
                this.shouldShowSelector = newShouldShow;
                this.dispatchEvent(new CustomEvent('camera-selector-visibility-changed', {
                    bubbles: true,
                    composed: true,
                    detail: { shouldShow: this.shouldShowSelector }
                }));
            }
        } finally {
            this.loading = false;
        }
    }

    selectCamera(camera) {
        this.selectedDeviceId = camera?.deviceId || '';
        const event = new CustomEvent('camera-selected', {
            bubbles: true,
            composed: true,
            detail: camera
        });
        this.dispatchEvent(event);
    }

    render() {
        if (!navigator.mediaDevices?.enumerateDevices) {
            return html``;
        }

        // Only show the dropdown when there are 2 or more cameras
        if (!this.loading && this.cameras.length < 2) {
            return html``;
        }

        return html`
<div class="navbar-item has-dropdown is-hoverable">
    <a class="navbar-link">
      <span class="icon">
        <i class="fa-solid fa-camera"></i>
      </span>
    </a>

    <div class="navbar-dropdown">
        ${this.loading
            ? html`<div class="navbar-item">${msg('Loading cameras...')}</div>`
            : this.cameras.map(
                    (camera) => html`<a
              @click=${() => this.selectCamera(camera)}
              class="navbar-item ${camera.deviceId === this.selectedDeviceId ? 'is-active' : ''}">
              ${camera.label}
              </a>`
                )
        }
    </div>
</div>
        `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('camera-menu', CameraMenu);
