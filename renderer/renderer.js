const { ipcRenderer } = require('electron');

document.getElementById('buttonScratch').addEventListener('click', () => {
    ipcRenderer.send('open-scratch-window');
});

document.getElementById('buttonLML').addEventListener('click', () => {
    ipcRenderer.send('open-lml-window');
});

document.getElementById('buttonEchidna').addEventListener('click', () => {
    ipcRenderer.send('connect-echidna');
});

document.getElementById('buttonCloseNotification').addEventListener('click', () => {
    document.getElementById('notificationEchidnaNoConnected').hidden = true;
});