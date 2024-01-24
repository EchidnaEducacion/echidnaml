const { ipcRenderer } = require('electron');

let echidnalinkOn = false;

ipcRenderer.on('switch-app', (event, value) => {
    if (value == 'scratch') {
        document.getElementById('iScratch').style.display = 'block';
        document.getElementById('iEditor').style.display = 'none';
    }

    if (value == 'lml') {
        document.getElementById('iScratch').style.display = 'none';
        document.getElementById('iEditor').style.display = 'block';
    }
});



// window.addEventListener('DOMContentLoaded', () => {
//     ipcRenderer.on('switch-app', (_event, value) => {
//         if (value == 'scratch') {
//             document.getElementById('iScratch').style.display = 'block';
//             document.getElementById('iEditor').style.display = 'none';
//         }

//         if (value == 'lml') {
//             document.getElementById('iScratch').style.display = 'none';
//             document.getElementById('iEditor').style.display = 'block';
//         }
//     })
// });


document.getElementById('buttonScratch').addEventListener('click', () => {
    document.getElementById('iScratch').style.display = 'block';
    document.getElementById('iEditor').style.display = 'none';
});

document.getElementById('buttonLML').addEventListener('click', () => {
    document.getElementById('iScratch').style.display = 'none';
    document.getElementById('iEditor').style.display = 'block';
});