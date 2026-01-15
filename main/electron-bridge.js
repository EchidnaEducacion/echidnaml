'use strict';
/**
 * Bridge to require Electron.
 * This file is crucial for testing. 
 * DO NOT change the structure without updating tests.
 */
const electron = require('electron');
module.exports = {
    ipcMain: electron.ipcMain,
    BrowserWindow: electron.BrowserWindow,
    screen: electron.screen,
    systemPreferences: electron.systemPreferences,
    Notification: electron.Notification,
    app: electron.app,
    dialog: electron.dialog
};
