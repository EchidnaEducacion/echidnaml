let echidnalinkOn = false;

const buttonEchidna = document.getElementById('buttonEchidna');
const notificationEchidnaNoConnected = document.getElementById('notificationEchidnaNoConnected');
const iconPlug = document.getElementById('iconPlug');
const textConectar = document.getElementById('textConectar');
const notificationEchidnaConnecting = document.getElementById('notificationEchidnaConnecting');

notificationEchidnaNoConnected.hidden = true;

notificationEchidnaConnecting.hidden = page == 'app';

buttonEchidna.addEventListener('click', () => {
    if(echidnalinkOn) return;
    console.log("clic en conexión");
    notificationEchidnaConnecting.hidden = false;
    ipcRenderer.send('connect-echidna');
});

document.getElementById('buttonCloseNotification').addEventListener('click', () => {
    document.getElementById('notificationEchidnaNoConnected').classList.remove('is-active');
});

window.addEventListener('DOMContentLoaded', () => {
    if(page === 'app'){
        ipcRenderer.send('ask-echidnalink-status');
    }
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

    ipcRenderer.on('switch-app', (_event, value) => {

        document.getElementById("blockApp").style.height = `${parseInt(0.85*value.size[1])}px`;
        //document.getElementById("blockApp").style.width = `${parseInt(0.95*value.size[0])}px`;

        if (value['echidnalinkOn']) {
            buttonEchidna.classList.remove("is-danger");
            buttonEchidna.classList.add("is-success");
            textConectar.innerHTML = "Echidna conectado!";
            iconPlug.classList.remove("fa-plug");
            iconPlug.classList.add('fa-plug-circle-check');
    
            notificationEchidnaNoConnected.hidden = true;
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