let echidnalinkOn = false;
//let echidnaHasBeenDisconnected = false;

const buttonEchidna = document.getElementById('buttonEchidna');
const labelConexion = document.getElementById('labelConexion');
const iconPlug = document.getElementById('iconPlug');
const textConectar = document.getElementById('textConectar');
const notificationEchidnaConnecting = document.getElementById('notificationEchidnaConnecting');
const echidnaHasBeenDisconnected = document.getElementById('echidnaHasBeenDisconnected');
const buttonCloseEchidnaHasBeenDisconnected = document.getElementById('buttonCloseEchidnaHasBeenDisconnected');

notificationEchidnaConnecting.hidden = page == 'app';

buttonEchidna.addEventListener('click', () => {
    //if(echidnalinkOn) return;
    console.log("clic en conexión");
    notificationEchidnaConnecting.hidden = echidnalinkOn;
    ipcRenderer.send('connect-echidna');
});

buttonCloseEchidnaHasBeenDisconnected.addEventListener('click', () => {
    echidnaHasBeenDisconnected.classList.remove('is-active');
})

window.addEventListener('DOMContentLoaded', () => {
    if (page === 'app') {
        ipcRenderer.send('ask-echidnalink-status');
    }
    ipcRenderer.on('echidnalink-status', (_event, value) => {
        notificationEchidnaConnecting.hidden = true;
        if (value == "1") {
            echidnalinkOn = true;
            buttonEchidna.classList.remove("is-danger");
            buttonEchidna.classList.add("is-success");
            labelConexion.classList.add("is-success");
            labelConexion.classList.remove("is-danger");
            labelConexion.innerHTML = "Echidna conectado";         
            textConectar.innerHTML = "Echidna conectado!";
            iconPlug.classList.remove("fa-plug");
            iconPlug.classList.add('fa-plug-circle-check');

        } else {
            echidnalinkOn = false;
            buttonEchidna.classList.add("is-danger");
            buttonEchidna.classList.remove("is-success");
            labelConexion.classList.add("is-danger");
            labelConexion.classList.remove("is-success");            
            if (value == "0") {
                textConectar.innerHTML = "Conectar";
                labelConexion.innerHTML = "Echidna desconectado";         
                iconPlug.classList.add("fa-plug");
            } else {
                textConectar.innerHTML = "Se ha desconectado la  placa!";
                labelConexion.innerHTML = "Echidna desconectado";         
                buttonEchidna.disabled = true;
                iconPlug.classList.add("fa-danger");
                echidnaHasBeenDisconnected.classList.add('is-active');
            }
            iconPlug.classList.remove('fa-plug-circle-check');


        }
    })

    ipcRenderer.on('switch-app', (_event, value) => {

        document.getElementById("blockApp").style.height = `${parseInt(0.85 * value.size[1])}px`;
        //document.getElementById("blockApp").style.width = `${parseInt(0.95*value.size[0])}px`;

        if (value['echidnalinkOn']) {
            buttonEchidna.classList.remove("is-danger");
            buttonEchidna.classList.add("is-success");
            labelConexion.classList.add("is-success");
            labelConexion.classList.remove("is-danger"); 
            labelConexion.classList.add("is-danger");
            labelConexion.innerHTML = "Echidna conectado"; 
            textConectar.innerHTML = "Echidna conectado!";
            iconPlug.classList.remove("fa-plug");
            iconPlug.classList.add('fa-plug-circle-check');
        }

        if (value['echidnalinHaveBeenDisconnected']) {
            textConectar.innerHTML = "Se ha desconectado la  placa!";
            labelConexion.innerHTML = "Echidna desconectado";
            buttonEchidna.disabled = true;
            iconPlug.classList.add("fa-danger");
            echidnaHasBeenDisconnected = true;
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