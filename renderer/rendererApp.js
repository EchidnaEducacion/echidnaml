const { ipcRenderer } = require('electron');

const page = "app";

document.getElementById('buttonScratch').addEventListener('click', () => {
    document.getElementById('iScratch').style.display = 'block';
    document.getElementById('iEditor').style.display = 'none';
    // if (!JSON.parse(window.localStorage.getItem('scratchHasBeenOpened'))) {
    //     window.localStorage.setItem("scratchHasBeenOpened", true);
    //     ipcRenderer.send('open-scratch-window', echidnalinkOn);
    // } else {
    //     document.getElementById('iScratch').style.display = 'block';
    //     document.getElementById('iEditor').style.display = 'none';
    // }

});

document.getElementById('buttonLML').addEventListener('click', () => {
    document.getElementById('iScratch').style.display = 'none';
    document.getElementById('iEditor').style.display = 'block';
});