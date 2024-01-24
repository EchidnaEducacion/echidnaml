const { ipcRenderer } = require('electron');

const page = "home";

document.getElementById('buttonScratch').addEventListener('click', () => {
    ipcRenderer.send('open-scratch-window', echidnalinkOn);
});

document.getElementById('buttonLML').addEventListener('click', () => {
    ipcRenderer.send('open-lml-window', echidnalinkOn);
});
