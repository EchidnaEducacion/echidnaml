'use strict';

const { state } = require('./state');

/**
 * Registra los manejadores de eventos IPC para la comunicación entre procesos.
 * @param {object} [overrides] - Opcional, para testing.
 */
function wireIpcHandlers(overrides = {}) {
    const deps = {
        ipcMain: require('./electron-bridge').ipcMain,
        BrowserWindow: require('./electron-bridge').BrowserWindow,
        changePort: require('./BoardManager').changePort,
        createHelpWindow: require('./WindowManager').createHelpWindow,
        confirmAndQuit: require('./utils').confirmAndQuit,
        state: require('./state').state,
        ...overrides
    };

    const { ipcMain, BrowserWindow, changePort, createHelpWindow, confirmAndQuit, state } = deps;

    // Evitar dobles registro si se re-creara la ventana (defensivo)
    ipcMain.removeAllListeners('exit');
    ipcMain.removeAllListeners('change-port');
    ipcMain.removeAllListeners('open-help');
    ipcMain.removeAllListeners('locale-changed');

    ipcMain.on('exit', async (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) await confirmAndQuit(win);
    });

    ipcMain.on('change-port', (_event, portPath) => {
        console.log(`changing port to ${portPath}`);
        changePort(portPath);
    });

    ipcMain.on('open-help', (_event, mode = 'help') => {
        console.log(`opening help window in mode: ${mode}`);
        createHelpWindow(mode);
    });

    ipcMain.on('locale-changed', (_event, locale) => {
        console.log(`locale changed to ${locale}`);
        state.currentLocale = locale;
    });
}

module.exports = {
    wireIpcHandlers
};
