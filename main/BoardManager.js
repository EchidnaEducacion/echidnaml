'use strict';

const { Notification } = require('electron');
const { state } = require('./state');
const { sendToRenderer } = require('./utils');
const { echidnalink } = require('./EchidnaLink');

/**
 * Marca y gestiona la bandera de cambio de puerto con un pequeño debounce.
 * @param {boolean} value
 */
function setChangingPort(value) {
    state.changingPort = value;
    if (value) {
        // Vuelve a false en breve para no bloquear eventos prolongadamente
        setTimeout(() => { state.changingPort = false; }, 100);
    }
}

/**
 * Cierra la placa actual si existe.
 */
function closeCurrentBoard() {
    if (state.board && typeof state.board.closeBoard === 'function') {
        try { state.board.closeBoard(); } catch (_) { /* no-op */ }
    }
}

/**
 * Cambia el puerto activo de la placa Echidna.
 * @param {string} portPath - Nuevo path del puerto serie.
 */
function changePort(portPath) {
    setChangingPort(true);
    console.log('closing board');
    closeCurrentBoard();

    if (state.activePort) state.echidnaLinkOnByPort[state.activePort] = false;

    console.log(`creating new board in port ${portPath} ('change-port' event)`);
    startEchidnaLink(portPath);
}

/**
 * Registra los manejadores de eventos del board una sola vez.
 * @param {any} board
 */
function registerBoardEvents(board) {
    if (board.eventsRegistered) return;

    board.eventEmitter.on('serialport-error', () => {
        console.log('Serialport error');
        sendToRenderer('board-not-found');
        new Notification({
            title: 'Attention',
            body:
                "Can't connect to the board. Possible causes:\n" +
                '- The board is not connected properly.\n' +
                '- Another application is using the serial port.\n' +
                '- The selected port is not correct.'
        }).show();
    });

    board.eventEmitter.on('board-closed', () => {
        console.log(`changingPort is ${state.changingPort}`);
        if (state.changingPort) {
            // Desconexión voluntaria por cambio de placa
            console.log('skip notify (intentional change)');
            return;
        }

        try {
            const portPath = board.board?.transport?.settings?.path;
            if (portPath) state.echidnaLinkOnByPort[portPath] = false;
        } catch (_) { /* no-op */ }

        console.log(state.echidnaLinkOnByPort);

        // Caso 3: Placa que estaba conectada se ha desconectado
        sendToRenderer('board-disconnected');

        new Notification({
            title: 'Board Disconnected',
            body: 'The Echidna board has been disconnected.'
        }).show();

        // Re-obtener puertos disponibles
        echidnalink.getPorts().then(ports => {
            sendToRenderer('echidnalink-ports', ports);
        }).catch(() => {/* no-op */ });
    });

    board.eventEmitter.on('board-ready', boardType => {
        const portPath = board.board?.transport?.settings?.path ?? '';
        state.echidnaLinkOnByPort[portPath] = true;
        state.activePort = portPath;

        console.log(
            `board-ready event received, echidnalinkOn: ${JSON.stringify(state.echidnaLinkOnByPort)}, activePort: ${state.activePort}`
        );

        sendToRenderer('echidna-board-type', boardType);
        sendToRenderer('echidnalink-active-port', portPath);
        sendToRenderer('board-connected');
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
            state.activePort = portPath;
            console.log(`Port saved for Firmata upload: ${portPath}`);
        }

        // Caso 2: Placa conectada pero sin Firmata instalado
        sendToRenderer('firmata-not-found');

        new Notification({
            title: 'Firmata Not Installed',
            body:
                'The connected board does not have Firmata firmware installed.\n' +
                'Firmata is required for the board to communicate with EchidnaML.\n' +
                'Please upload Firmata Arduino IDE.'
        }).show();
    });

    board.eventsRegistered = true;
}

/**
 * Inicia la conexión con la placa Echidna en el puerto especificado.
 * @param {string|null} portPath
 */
async function startEchidnaLink(portPath = null) {
    console.log(`startEchidnaLink called with port: ${portPath}`);

    // Enviar evento de búsqueda ANTES de iniciar el proceso
    sendToRenderer('board-searching');

    try {
        const result = await echidnalink.startBoard(portPath);

        // Caso 1: No se encontró ninguna placa conectada
        if (!result || !result.portPath) {
            console.log('No Echidna board found in any port');
            sendToRenderer('board-not-found');
            new Notification({
                title: 'Board Not Found',
                body:
                    'No Echidna board detected.\n' +
                    'Please connect an Echidna board to a USB port.'
            }).show();
            return;
        }

        // Caso 2: Se encontró puerto pero no se pudo crear la instancia de la placa
        if (!result.board) {
            console.log('Port found but board instance could not be created');
            sendToRenderer('board-not-found');
            return;
        }

        state.board = result.board;
        state.board.init(state.wsServer, result.portPath);
        registerBoardEvents(state.board);

    } catch (err) {
        console.error('startEchidnaLink error:', err);
        sendToRenderer('board-not-found');
    }
}

module.exports = {
    closeCurrentBoard,
    changePort,
    startEchidnaLink
};
