export class ElectronBoardAdapter {
    constructor(ipc) {
        this.ipc = ipc;
    }

    subscribe(handlers) {
        for (const [event, handler] of Object.entries(handlers)) {
            this.ipc.receive(event, handler);
        }
    }

    selectPort(port) {
        this.ipc.send('change-port', port);
    }

    uploadFirmata() {
        this.ipc.send('upload-firmata');
    }
}
