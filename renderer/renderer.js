const { ipcRenderer } = require('electron');

document.getElementById('buttonScratch').addEventListener('click', () => {
    ipcRenderer.send('open-scratch-window');
});

document.getElementById('buttonLML').addEventListener('click', () => {
    ipcRenderer.send('open-lml-window');
});

document.getElementById('buttonCloseNotification').addEventListener('click', () => {
    document.getElementById('notificationEchidnaNoConnected').hidden = true;
});

const buttonEchidna = document.getElementById('buttonEchidna');
const notificationEchidnaNoConnected = document.getElementById('notificationEchidnaNoConnected');
const notificationEchidnaConnecting = document.getElementById('notificationEchidnaConnecting');

notificationEchidnaNoConnected.hidden = true;
notificationEchidnaConnecting.hidden = false;

buttonEchidna.addEventListener('click', () => {
    console.log("clic en conexión")
    ipcRenderer.send('connect-echidna');
});


ipcRenderer.on('echidnalink-status', (_event, value) => {
    notificationEchidnaConnecting.hidden = true;
    if (value == "1") {
        buttonEchidna.classList.remove("is-danger");
        buttonEchidna.classList.add("is-success");
        buttonEchidna.innerHTML = "Echidna conectado!";
        notificationEchidnaNoConnected.hidden = true;
    } else {
        notificationEchidnaNoConnected.hidden = false;
    }
})
