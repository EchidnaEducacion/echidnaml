'use strict';

const { ipcMain, BrowserWindow } = require('electron');
const { state } = require('./state');
const { changePort } = require('./BoardManager');
const { createHelpWindow } = require('./WindowManager');
const { confirmAndQuit } = require('./utils');
const { uploadFirmata } = require('./FirmataUploader');

/**
 * Registra los manejadores de eventos IPC para la comunicación entre procesos.
 */
function wireIpcHandlers() {
    // Evitar dobles registro si se re-creara la ventana (defensivo)
    ipcMain.removeAllListeners('exit');
    ipcMain.removeAllListeners('change-port');
    ipcMain.removeAllListeners('open-help');
    ipcMain.removeAllListeners('locale-changed');
    ipcMain.removeAllListeners('upload-firmata');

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

    ipcMain.on('upload-firmata', async () => {
        console.log('IPC: upload-firmata received');
        await uploadFirmata();
    });
}

module.exports = {
    wireIpcHandlers
};
