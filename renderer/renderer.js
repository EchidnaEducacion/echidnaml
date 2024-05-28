const { ipcRenderer } = require('electron');
var pjson = require('../package.json');

const page = "home";

const version = pjson.version;

document.getElementById('version').textContent = version;

document.getElementById('buttonSalir').addEventListener('click', () => {
    ipcRenderer.send('exit');
});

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
