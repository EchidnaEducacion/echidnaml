'use strict';

const { echidnalink } = require('./EchidnaLink');
const { state } = require('./state');
const { sendToRenderer } = require('./utils');
const { Notification } = require('./electron-bridge');

/**
 * Marca la detección de la tarjeta como completa y cierra la splash screen.
 * Usa require dinámico para evitar dependencia circular con WindowManager.
 */
function markBoardDetectionComplete() {
    if (state.boardDetectionComplete) return; // Ya se completó

    console.log('Board detection complete, signaling to close splash');
    state.boardDetectionComplete = true;

    // Require dinámico para evitar dependencia circular
    const { tryShowMainWindow } = require('./WindowManager');
    tryShowMainWindow();
}

/**
 * Marca y gestiona la bandera de cambio de puerto con un pequeño debounce.
 * @param {string} portPath 
 */
function changePort(portPath) {
    if (state.changingPort) return;

    state.changingPort = true;
    console.log(`changing port to ${portPath}`);
    sendToRenderer('board-searching');

    startEchidnaLink(portPath);

    setTimeout(() => {
        state.changingPort = false;
    }, 500);
}

/**
 * Cierra la conexión de la placa actual si existe.
 */
function closeCurrentBoard() {
    if (!state.board || !state.board.serialport || !state.board.serialport.isOpen) return Promise.resolve();
    const { serialport } = state.board;
    state.board = null;
    // Resolves even on error: callers only need the native close to be finished.
    return new Promise(resolve => serialport.close(error => {
        if (error) console.error('Error al cerrar el puerto serie:', error.message);
        else console.log('Puerto serie cerrado');
        resolve();
    }));
}

/**
 * Registra los manejadores de eventos del board una sola vez.
 * @param {any} board
 * @param {object} deps - Dependencias (para testing)
 */
function registerBoardEvents(board, deps = { sendToRenderer, Notification, echidnalink, state }) {
    if (board.eventsRegistered) return;

    const { sendToRenderer: _sendToRenderer, Notification: _Notification, echidnalink: _echidnalink, state: _state } = deps;

    board.eventEmitter.on('serialport-error', () => {
        console.log('Serialport error');
        _sendToRenderer('board-not-found');
        // Notificación desactivada - la información se muestra en la ventana modal
        // new _Notification({
        //     title: 'Attention',
        //     body:
        //         "Can't connect to the board. Possible causes:\n" +
        //         '- The board is not connected properly.\n' +
        //         '- Another application is using the serial port.\n' +
        //         '- The selected port is not correct.'
        // }).show();

        // Error de conexión: cerrar splash
        markBoardDetectionComplete();
    });

    board.eventEmitter.on('board-closed', () => {
        console.log(`changingPort is ${_state.changingPort}`);
        if (_state.changingPort) {
            // Desconexión voluntaria por cambio de placa
            console.log('skip notify (intentional change)');
            return;
        }
        if (_state.quitting) {
            // The app closes the port when quitting. Searching ports now would leave a native call
            // running while the app exits, which aborts it on macOS.
            console.log('skip notify (quitting)');
            return;
        }

        try {
            const portPath = board.board?.transport?.settings?.path;
            if (portPath) _state.echidnaLinkOnByPort[portPath] = false;
        } catch (_) { /* no-op */ }

        console.log(_state.echidnaLinkOnByPort);

        // Caso 3: Placa que estaba conectada se ha desconectado
        _sendToRenderer('board-disconnected');

        // Notificación desactivada - la información se muestra en la ventana modal
        // new _Notification({
        //     title: 'Board Disconnected',
        //     body: 'The Echidna board has been disconnected.'
        // }).show();

        // Re-obtener puertos disponibles
        _echidnalink.getPorts().then(ports => {
            _sendToRenderer('echidnalink-ports', ports);
        }).catch(() => {/* no-op */ });
    });

    board.eventEmitter.on('board-ready', boardType => {
        const portPath = board.board?.transport?.settings?.path ?? '';
        _state.echidnaLinkOnByPort[portPath] = true;
        _state.activePort = portPath;

        console.log(
            `board-ready event received, echidnalinkOn: ${JSON.stringify(_state.echidnaLinkOnByPort)}, activePort: ${_state.activePort}`
        );

        _sendToRenderer('echidna-board-type', boardType);
        _sendToRenderer('echidnalink-active-port', portPath);
        _sendToRenderer('board-connected');

        // Tarjeta detectada y lista: cerrar splash
        markBoardDetectionComplete();
    });

    board.eventEmitter.on('change-port', (portPath) => {
        console.log(`Board is not I2C and A5 level is low. Resetting port to ${portPath}`);
        changePort(portPath);
    });

    board.eventEmitter.on('firmata-not-detected', () => {
        console.log('Firmata not detected on connected board');

        // Guardar el puerto aunque Firmata no esté instalado
        // para poder usarlo en la función uploadFirmata
        const portPath = board.board?.transport?.settings?.path ?? board.portPath ?? '';
        if (portPath) {
            _state.activePort = portPath;
            console.log(`Port saved for Firmata upload: ${portPath}`);
        }

        // Caso 2: Placa conectada pero sin Firmata instalado
        _sendToRenderer('firmata-not-found');

        // Notificación desactivada - la información se muestra en la ventana modal
        // new _Notification({
        //     title: 'Firmata Not Installed',
        //     body:
        //         'The connected board does not have Firmata firmware installed.\n' +
        //         'Firmata is required for the board to communicate with EchidnaML.\n' +
        //         'Please upload Firmata Arduino IDE.'
        // }).show();

        // Detección completa (sin Firmata): cerrar splash
        markBoardDetectionComplete();
    });

    board.eventsRegistered = true;
}

/**
 * Inicia la conexión con una placa EchidnaLink en el puerto especificado.
 * @param {string} portPath - El path del puerto serie.
 * @param {object} [overrides] - Opcional, para testing.
 */
async function startEchidnaLink(portPath, overrides = {}) {
    const deps = {
        echidnalink: require('./EchidnaLink').echidnalink,
        sendToRenderer: require('./utils').sendToRenderer,
        state: require('./state').state,
        Notification: require('./electron-bridge').Notification,
        ...overrides
    };
    const { echidnalink: _echidnalink, sendToRenderer: _sendToRenderer, state: _state } = deps;

    console.log(`startEchidnaLink called with port: ${portPath}`);

    // Enviar evento de búsqueda ANTES de iniciar el proceso
    _sendToRenderer('board-searching');

    try {
        const result = await _echidnalink.startBoard(portPath);

        // Caso 1: No se encuentra el puerto
        if (result.portPath === null) {
            console.log('Board not found in startup');
            _sendToRenderer('board-not-found');

            // Notificación desactivada - la información se muestra en la ventana modal
            // new (deps.Notification)({
            //     title: 'Echidna Not Found',
            //     body: 'Please check the connection and try again.'
            // }).show();

            // No se encontró tarjeta: cerrar splash
            markBoardDetectionComplete();
            return;
        }

        // Caso 2: Se encontró puerto pero no se pudo crear la instancia de la placa
        if (!result.board) {
            console.log('Port found but board instance could not be created');
            _sendToRenderer('board-not-found');
            markBoardDetectionComplete();
            return;
        }

        _state.board = result.board;
        _state.board.init(_state.wsServer, result.portPath);
        registerBoardEvents(_state.board, deps);

    } catch (err) {
        console.error('startEchidnaLink error:', err);
        _sendToRenderer('board-not-found');
        markBoardDetectionComplete();
    }
}

module.exports = {
    closeCurrentBoard,
    changePort,
    startEchidnaLink
};
