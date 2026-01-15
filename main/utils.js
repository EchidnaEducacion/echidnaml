'use strict';

const { state } = require('./state');

/**
 * Envía un mensaje a la ventana principal si existe.
 * @param {string} channel
 * @param {any} payload
 */
function sendToRenderer(channel, payload) {
    if (state.mainWindow && !state.mainWindow.isDestroyed()) {
        state.mainWindow.webContents.send(channel, payload);
    }
}

/**
 * Previene que el usuario recargue la ventana con F5, Ctrl+R o Cmd+R.
 * @param {import('electron').BrowserWindow} win
 */
function preventReload(win) {
    win.webContents.on('before-input-event', (event, input) => {
        // Prevenir F5
        if (input.key === 'F5') {
            event.preventDefault();
            return;
        }

        // Prevenir Ctrl+R (Windows/Linux) o Cmd+R (macOS)
        if ((input.control || input.meta) && input.key.toLowerCase() === 'r') {
            event.preventDefault();
            return;
        }
    });
}

/**
 * Muestra un diálogo de confirmación antes de salir.
 * @param {import('electron').BrowserWindow} win
 * @param {any} [deps] - Opcional, para testing.
 */
async function confirmAndQuit(win, deps = require('./electron-bridge')) {
    const { dialog, app } = deps;
    const { response } = await dialog.showMessageBox(win, {
        type: 'question',
        buttons: ['Cancelar', 'Salir'],
        defaultId: 0,
        cancelId: 0,
        title: 'Salir de la aplicación',
        message: '¿Estás seguro de que quieres salir?',
        detail: 'Se cerrará la conexión con la placa Echidna y la aplicación se cerrará.'
    });

    if (response === 1) {
        if (win && !win.isDestroyed()) {
            win.removeAllListeners('close');
        }
        app.quit();
    }
}

module.exports = {
    sendToRenderer,
    preventReload,
    confirmAndQuit
};
