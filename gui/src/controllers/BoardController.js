import { isWeb } from '../hardware/platform.js';
import { WebSerialBoardAdapter } from '../hardware/WebSerialBoardAdapter.mjs';

/**
 * Controller to manage Echidna board status and Electron IPC events.
 */
export class BoardController {
    constructor(host) {
        this.host = host;
        host.addController(this);

        this.status = 'not-found';
        this.boardType = 'black-i2c';
        this.searching = !isWeb;
        this.activePort = isWeb ? '' : window.localStorage.getItem('activePort') || '';
        this.connecting = false;
        this.firmataNotFoundVisible = 0;
        // Web only. null or { state: 'offer' | 'uploading' | 'error', progress }
        this.firmataUpload = null;
        this.echidnaNotFoundVisible = 0;
        this.echidnaHasBeenDisconnectedModalVisible = 0;
        this.notificationEchidnaConnectingVisible = 1;
        this.boardConnectedSuccessVisible = 0;
        this._pendingBoardConnected = false;
        this._pendingBoardType = null;

        // Bind methods
        this._handleSearching = this._handleSearching.bind(this);
        this._handleConnected = this._handleConnected.bind(this);
        this._handleActivePort = this._handleActivePort.bind(this);
        this._handleBoardType = this._handleBoardType.bind(this);
        this._handleNotFound = this._handleNotFound.bind(this);
        this._handleNoFirmata = this._handleNoFirmata.bind(this);
        this._handleDisconnected = this._handleDisconnected.bind(this);

        if (isWeb) {
            const handlers = {
                'board-searching': () => {
                    this.status = 'searching';
                    this.connecting = true;
                    this.firmataUpload = null;
                    this.host.requestUpdate();
                },
                'board-connected': this._handleConnected,
                'echidna-board-type': this._handleBoardType,
                'board-not-found': this._handleNotFound,
                'firmata-not-found': () => {
                    this.firmataUpload = { state: 'offer' };
                    this._handleNoFirmata();
                },
                'firmata-upload-progress': progress => {
                    this.connecting = true;
                    this.firmataUpload = { state: 'uploading', progress };
                    this.host.requestUpdate();
                },
                'firmata-upload-error': () => {
                    this.firmataUpload = { state: 'error' };
                    this._handleNoFirmata();
                },
                'board-disconnected': this._handleDisconnected,
                'new-board-connected': () => this.sendBoardType()
            };
            this.adapter = new WebSerialBoardAdapter(navigator.serial, (event, value) => {
                const handler = handlers[event];
                if (handler) handler(value);
                else this.hardwarePort?.postMessage({ event, value });
            });
        }
    }

    connect() {
        return this.adapter.selectPort();
    }

    uploadFirmata() {
        return this.adapter.uploadFirmata();
    }

    closeFirmataUpload() {
        this.firmataUpload = null;
        this.host.requestUpdate();
    }

    attachScratch(frame) {
        this.hardwarePort?.close();
        const channel = new MessageChannel();
        this.hardwarePort = channel.port1;
        this.hardwarePort.onmessage = ({ data }) => {
            if (data?.event === 'echidnaml:ready') {
                if (this.adapter.board?.isReady) this.sendBoardType();
            } else if (typeof data?.event === 'string') {
                this.adapter.dispatch(data.event, data.value);
            }
        };
        frame.contentWindow.postMessage({ type: 'echidnaml:hardware-port' }, location.origin, [channel.port2]);
    }

    sendBoardType() {
        this.hardwarePort?.postMessage({ event: 'new-board-connected', value: this.boardType });
    }

    hostDisconnected() {
        this.hardwarePort?.close();
    }

    hostConnected() {
        if (isWeb) return;
        window.electron.receive('board-searching', this._handleSearching);
        window.electron.receive('board-connected', this._handleConnected);
        window.electron.receive('echidnalink-active-port', this._handleActivePort);
        window.electron.receive('echidna-board-type', this._handleBoardType);
        window.electron.receive('board-not-found', this._handleNotFound);
        window.electron.receive('firmata-not-found', this._handleNoFirmata);
        window.electron.receive('board-disconnected', this._handleDisconnected);
    }

    _handleSearching() {
        this.status = 'searching';
        this.searching = true;
        this.notificationEchidnaConnectingVisible = 0;
        this.host.requestUpdate();
    }

    _handleConnected() {
        this.status = 'connected';
        this.searching = false;
        this.connecting = false;
        this.notificationEchidnaConnectingVisible = 0;
        this._pendingBoardConnected = true;
        this._tryShowSuccessModal();
        this.host.requestUpdate();
    }

    _handleActivePort(port) {
        this.activePort = port || '';
        window.localStorage.setItem('activePort', this.activePort);
        this.host.requestUpdate();
    }

    _handleBoardType(type) {
        this.boardType = type;
        this._pendingBoardType = type;
        this._tryShowSuccessModal();
        this.host.requestUpdate();
    }

    _tryShowSuccessModal() {
        // Show success modal only when both events have been received
        if (this._pendingBoardConnected && this._pendingBoardType) {
            this.boardConnectedSuccessVisible = 1;
            // Reset pending flags
            this._pendingBoardConnected = false;
            this._pendingBoardType = null;
            this.host.requestUpdate();
        }
    }

    closeBoardConnectedSuccessModal() {
        this.boardConnectedSuccessVisible = 0;
        this.host.requestUpdate();
    }

    _handleNotFound() {
        this.status = 'not-found';
        this.echidnaNotFoundVisible = 1;
        this.searching = false;
        this.connecting = false;
        this.activePort = '';
        window.localStorage.setItem('activePort', '');
        this.host.requestUpdate();
    }

    _handleNoFirmata() {
        this.status = 'no-firmata';
        this.firmataNotFoundVisible = 1;
        this.searching = false;
        this.connecting = false;
        this.activePort = '';
        window.localStorage.setItem('activePort', '');
        this.host.requestUpdate();
    }

    _handleDisconnected() {
        this.status = 'disconnected';
        this.connecting = false;
        this.echidnaHasBeenDisconnectedModalVisible = 1;
        this.searching = false;
        this.activePort = '';
        window.localStorage.setItem('activePort', '');
        this.host.requestUpdate();
    }

    confirmPortChange(port) {
        this.connecting = true;
        this.host.notificationEchidnaConnectingVisible = 1;
        window.electron.send('change-port', port);
    }
}
