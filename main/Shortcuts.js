'use strict';

const { globalShortcut } = require('electron');
const { state } = require('./state');

/**
 * Registra los atajos de teclado globales (ej: zoom).
 */
function registerShortcuts() {
    // Limpia antes por si re-entrara
    globalShortcut.unregisterAll();

    globalShortcut.register('CommandOrControl+Up', () => {
        state.zoomFactor = Math.min(5, state.zoomFactor + 0.1);
        if (state.mainWindow) state.mainWindow.webContents.setZoomFactor(state.zoomFactor);
    });

    globalShortcut.register('CommandOrControl+Down', () => {
        state.zoomFactor = Math.max(0.25, state.zoomFactor - 0.1);
        if (state.mainWindow) state.mainWindow.webContents.setZoomFactor(state.zoomFactor);
    });
}

module.exports = {
    registerShortcuts
};
