const { ipcRenderer } = require('electron');

let echidnalinkOn = false;

document.getElementById('buttonScratch').addEventListener('click', () => {
    ipcRenderer.send('open-scratch-window', echidnalinkOn);
});

document.getElementById('buttonLML').addEventListener('click', () => {
    ipcRenderer.send('open-lml-window', echidnalinkOn);
});

document.getElementById('buttonCloseNotification').addEventListener('click', () => {
    document.getElementById('notificationEchidnaNoConnected').classList.remove('is-active');
});

const buttonEchidna = document.getElementById('buttonEchidna');
const notificationEchidnaNoConnected = document.getElementById('notificationEchidnaNoConnected');
const notificationEchidnaConnecting = document.getElementById('notificationEchidnaConnecting');
const iconPlug = document.getElementById('iconPlug');
const textConectar = document.getElementById('textConectar');

notificationEchidnaNoConnected.hidden = true;
notificationEchidnaConnecting.hidden = false;

buttonEchidna.addEventListener('click', () => {
    if(echidnalinkOn) return;
    console.log("clic en conexión");
    notificationEchidnaConnecting.hidden = false;
    ipcRenderer.send('connect-echidna');
});


ipcRenderer.on('echidnalink-status', (_event, value) => {
    notificationEchidnaConnecting.hidden = true;
    if (value == "1") {
        echidnalinkOn = true;
        buttonEchidna.classList.remove("is-danger");
        buttonEchidna.classList.add("is-success");
        textConectar.innerHTML = "Echidna conectado!";
        iconPlug.classList.remove("fa-plug");
        iconPlug.classList.add('fa-plug-circle-check');

        notificationEchidnaNoConnected.hidden = true;
    } else {
        echidnalinkOn = false;
        document.getElementById('notificationEchidnaNoConnected').classList.add('is-active');
    }
})
