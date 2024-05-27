const { ipcRenderer } = require('electron');

const page = "home";

document.getElementById('buttonScratch').addEventListener('click', () => {
    ipcRenderer.send('open-scratch-window', echidnalinkOn);
});

document.getElementById('imgScratch').addEventListener('click', () => {
    ipcRenderer.send('open-scratch-window', echidnalinkOn);
});

document.getElementById('buttonLML').addEventListener('click', () => {
    document.getElementById('buttonScratch').disabled = true;
    ipcRenderer.send('open-lml-window', echidnalinkOn);
});

document.getElementById('imgLML').addEventListener('click', () => {
    document.getElementById('buttonScratch').disabled = true;
    ipcRenderer.send('open-lml-window', echidnalinkOn);
});
