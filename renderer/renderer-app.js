const { ipcRenderer } = require('electron');

let echidnalinkOn = false;

const buttonEchidna = document.getElementById('buttonEchidna');

buttonEchidna.addEventListener('click', () => {
    if (echidnalinkOn) return;
    console.log("clic en conexión");
    //notificationEchidnaConnecting.hidden = false;
    ipcRenderer.send('connect-echidna');
});


ipcRenderer.on('echidnalink-status', (_event, value) => {    
    //notificationEchidnaConnecting.hidden = true;
    if (value == "1") {
        echidnalinkOn = true;
        buttonEchidna.classList.remove("is-danger");
        buttonEchidna.classList.add("is-success");
        //textConectar.innerHTML = "Echidna conectado!";
        //iconPlug.classList.remove("fa-plug");
        //iconPlug.classList.add('fa-plug-circle-check');

        //notificationEchidnaNoConnected.hidden = true;
    } else {
        echidnalinkOn = false;
        //document.getElementById('notificationEchidnaNoConnected').classList.add('is-active');
    }
})


window.addEventListener('DOMContentLoaded', () => {
    ipcRenderer.on('switch-app', (_event, value) => {

        echidnalinkOn = value['echidnalinkOn'];
        if (echidnalinkOn) {
            buttonEchidna.classList.remove("is-danger");
            buttonEchidna.classList.add("is-success");
        }

        if (value['app'] == 'scratch') {
            document.getElementById('iScratch').style.display = 'block';
            document.getElementById('iEditor').style.display = 'none';
        }

        if (value['app'] == 'lml') {
            document.getElementById('iScratch').style.display = 'none';
            document.getElementById('iEditor').style.display = 'block';
        }
    })
});


document.getElementById('buttonScratch').addEventListener('click', () => {
    document.getElementById('iScratch').style.display = 'block';
    document.getElementById('iEditor').style.display = 'none';
});

document.getElementById('buttonLML').addEventListener('click', () => {
    document.getElementById('iScratch').style.display = 'none';
    document.getElementById('iEditor').style.display = 'block';
});