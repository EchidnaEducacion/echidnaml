'use strict';

const { BrowserWindow, screen, systemPreferences, app } = require('./electron-bridge');
const path = require('path');
const { state, constants } = require('./state');
const { preventReload, confirmAndQuit, sendToRenderer } = require('./utils');
const { echidnalink } = require('./EchidnaLink');
const { startEchidnaLink } = require('./BoardManager');

/**
 * Intenta mostrar la ventana principal si se cumplen todas las condiciones.
 * Solo muestra la ventana si:
 * - Se ha completado la detección de la tarjeta (conectada, no encontrada, o sin Firmata)
 * - La ventana principal está lista (ready-to-show)
 */
function tryShowMainWindow() {
    if (state.boardDetectionComplete && state.mainWindowReady) {
        console.log('Board detection complete and main window ready, closing splash and showing main window');

        // Cerrar splash screen
        if (state.splashWindow && !state.splashWindow.isDestroyed()) {
            state.splashWindow.close();
            state.splashWindow = null;
        }

        // Mostrar ventana principal
        if (state.mainWindow && !state.mainWindow.isDestroyed()) {
            state.mainWindow.show();
        }
    }
}

/**
 * Crea la ventana de splash screen.
 * @returns {import('electron').BrowserWindow}
 */
function createSplashWindow() {
    const { width: scrW, height: scrH } = screen.getPrimaryDisplay().size;

    // Dimensiones exactas de la imagen splash
    const splashWidth = 500;
    const splashHeight = 650;

    // Calcular posición centrada
    const x = Math.floor((scrW - splashWidth) / 2);
    const y = Math.floor((scrH - splashHeight) / 2);

    const splash = new BrowserWindow({
        width: splashWidth,
        height: splashHeight,
        x: x,
        y: y,
        frame: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
        }
    });

    splash.loadFile(path.join(__dirname, 'splash.html'));

    splash.once('ready-to-show', () => {
        console.log('Splash ready-to-show, waiting for board detection...');
        splash.show();

        // Iniciar servicios ligeros durante la splash
        console.log('Starting lightweight services during splash screen...');

        // Refresco periódico de puertos
        if (!state.portScanInterval) {
            state.portScanInterval = setInterval(async () => {
                try {
                    // Kept so that quitting can wait for it: a native call finishing after exit aborts the app.
                    state.portScan = echidnalink.getPorts();
                    const ports = await state.portScan;
                    sendToRenderer('echidnalink-ports', ports);
                } catch (_) { /* no-op */ }
            }, constants.PORT_SCAN_MS);
        }

        console.log('starting websocket');
        state.wsServer = echidnalink.startWebSocket();
    });

    return splash;
}

/**
 * Crea la ventana principal.
 * @returns {import('electron').BrowserWindow}
 */
function createMainWindow() {
    const { width: scrW, height: scrH } = screen.getPrimaryDisplay().size;

    if (constants.IS_MAC) {
        // No bloquear: pedir permisos de cámara si aplica (no esperamos el resultado)
        systemPreferences.askForMediaAccess('camera')
            .then(() => console.log('OK camera'))
            .catch(() => {/* no-op */ });
    }

    const targetHeight = Math.floor(scrH * 0.9);
    const targetWidth = Math.floor(targetHeight * 1.78);

    console.log(`screen width: ${scrW}, height: ${scrH}`);
    console.log(`window width: ${targetWidth}, height: ${targetHeight}`);

    const win = new BrowserWindow({
        width: targetWidth,
        height: targetHeight,
        minWidth: 1068,
        minHeight: 600,
        show: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: true,
            contextIsolation: true,
            webviewTag: false,
            sandbox: true,
        }
    });

    win.setMenu(null);

    function startBoardSearchOnce() {
        if (state.mainWindowLoaded) return;

        state.mainWindowLoaded = true;
        sendToRenderer('ready-to-measure', null);
        console.log('Main window DOM ready, starting board search...');

        startEchidnaLink(null).catch(err => {
            console.error('Error starting board:', err);
        });
    }

    // Prevenir recarga con F5, Ctrl+R o Cmd+R
    preventReload(win);

    // Evita perder cambios al recargar
    win.webContents.on('will-prevent-unload', (e) => {
        console.log(e);
        e.preventDefault();
    });

    // Inicia la detección cuando el DOM está listo, sin esperar a recursos externos del frontend.
    win.webContents.on('dom-ready', () => {
        startBoardSearchOnce();
    });

    win.webContents.on('did-finish-load', () => {
        console.log('Main window finished loading');
    });

    win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
        console.error(`Main window failed to load (${errorCode}): ${errorDescription} - ${validatedURL}`);
    });

    win.on('close', async (event) => {
        console.log('window close');
        event.preventDefault();
        await confirmAndQuit(win);
    });

    win.on('closed', () => {
        console.log('window closed');
        app.quit();
    });

    win.on('ready-to-show', async () => {
        console.log('Main window ready-to-show');

        // Marcar que la ventana principal está lista
        state.mainWindowReady = true;

        // Intentar mostrar la ventana principal (solo si ha pasado SPLASH_TIME)
        tryShowMainWindow();
    });

    if (constants.OPEN_DEV_TOOLS) {
        win.webContents.openDevTools();
    }

    return win;
}

/**
 * Crea una ventana de error simple.
 * @returns {import('electron').BrowserWindow}
 */
function ensureErrorWindow() {
    if (state.errorWindow && !state.errorWindow.isDestroyed()) return state.errorWindow;

    state.errorWindow = new BrowserWindow({
        width: 1100,
        height: 200,
        show: false,
    });
    return state.errorWindow;
}

/**
 * Crea o muestra la ventana de ayuda.
 * @param {string} mode - 'help' para ayuda local o 'manual' para la URL del manual
 * @returns {import('electron').BrowserWindow}
 */
function createHelpWindow(mode = 'help') {
    // Si ya existe y no está destruida, la enfocamos y actualizamos el contenido
    if (state.helpWindow && !state.helpWindow.isDestroyed()) {
        state.helpWindow.focus();
        if (mode === 'manual') {
            state.helpWindow.loadURL('https://echidna.es/manual/');
        } else {
            state.helpWindow.loadURL(`file://${__dirname}/../gui/dist/index.html?screen=help&locale=${state.currentLocale}`);
        }
        return state.helpWindow;
    }

    const { width: scrW, height: scrH } = screen.getPrimaryDisplay().size;
    const targetHeight = Math.floor(scrH * 0.8);
    const targetWidth = Math.floor(scrW * 0.7);

    state.helpWindow = new BrowserWindow({
        width: targetWidth,
        height: targetHeight,
        minWidth: 800,
        minHeight: 600,
        show: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: true,
            contextIsolation: true,
            webviewTag: false,
            sandbox: true,
        }
    });

    state.helpWindow.setMenu(null);

    // Prevenir recarga con F5, Ctrl+R o Cmd+R
    preventReload(state.helpWindow);

    state.helpWindow.on('closed', () => {
        state.helpWindow = null;
    });

    // Cargar el contenido según el modo
    if (mode === 'manual') {
        state.helpWindow.loadURL('https://echidna.es/manual/');
    } else {
        state.helpWindow.loadURL(`file://${__dirname}/../gui/dist/index.html?screen=help&locale=${state.currentLocale}`);
    }

    state.helpWindow.once('ready-to-show', () => {
        state.helpWindow.show();
    });

    if (constants.OPEN_DEV_TOOLS) {
        state.helpWindow.webContents.openDevTools();
    }

    return state.helpWindow;
}

module.exports = {
    createSplashWindow,
    createMainWindow,
    ensureErrorWindow,
    createHelpWindow,
    tryShowMainWindow
};
