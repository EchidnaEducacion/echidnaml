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

/**
 * Avisa de que el servidor web interno no ha podido arrancar y cierra la aplicación
 * cuando el usuario acepta el aviso.
 * @param {NodeJS.ErrnoException} err - El error del servidor.
 * @param {number} port - El puerto en el que debía escuchar.
 * @param {any} [deps] - Opcional, para testing.
 */
async function showWebServerErrorAndQuit(err, port, deps = require('./electron-bridge')) {
    const { dialog, app, BrowserWindow } = deps;

    // La splash está siempre encima y taparía el aviso.
    if (state.splashWindow && !state.splashWindow.isDestroyed()) {
        state.splashWindow.close();
        state.splashWindow = null;
    }

    const detail = err && err.code === 'EADDRINUSE'
        ? `Otro programa está usando el puerto ${port}. Ciérralo y vuelve a abrir EchidnaML.`
        : `Vuelve a abrir EchidnaML. Si el problema continúa, reinicia el ordenador.\n\nDetalle: ${err && err.message}`;

    const options = {
        type: 'error',
        buttons: ['Cerrar'],
        defaultId: 0,
        title: 'EchidnaML',
        message: 'No se ha podido iniciar EchidnaML',
        detail
    };

    if (process.platform === 'darwin') {
        // Sin ventanas visibles, macOS deja el aviso detrás de las demás aplicaciones, y
        // app.focus({ steal: true }) no lo evita. Una ventana transparente siempre encima lo sostiene.
        const parent = new BrowserWindow({
            width: 460,
            height: 300,
            frame: false,
            transparent: true,
            resizable: false,
            alwaysOnTop: true
        });
        await dialog.showMessageBox(parent, options);
    } else {
        await dialog.showMessageBox(options);
    }

    // Sin esto, la ventana principal (oculta) pediría confirmación para salir.
    if (state.mainWindow && !state.mainWindow.isDestroyed()) {
        state.mainWindow.removeAllListeners('close');
    }
    app.quit();
}

module.exports = {
    sendToRenderer,
    preventReload,
    confirmAndQuit,
    showWebServerErrorAndQuit
};
