let echidnalinkOn = false;

const labelConexion = document.getElementById('labelConexion');
const notificationEchidnaConnecting = document.getElementById('notificationEchidnaConnecting');
const echidnaHasBeenDisconnected = document.getElementById('echidnaHasBeenDisconnected');
const buttonCloseEchidnaHasBeenDisconnected = document.getElementById('buttonCloseEchidnaHasBeenDisconnected');
const echidnaNotFound = document.getElementById('echidnaNotFound');
const buttonCloseEchidnaNotFound = document.getElementById('buttonCloseEchidnaNotFound');

notificationEchidnaConnecting.hidden = page == 'app';

buttonCloseEchidnaHasBeenDisconnected.addEventListener('click', () => {
    echidnaHasBeenDisconnected.classList.remove('is-active');
})

if(echidnaNotFound){
    buttonCloseEchidnaNotFound.addEventListener('click', () => {
        echidnaNotFound.classList.remove('is-active');
    })
}


window.addEventListener('DOMContentLoaded', () => {
    if (page === 'app') {
        ipcRenderer.send('ask-echidnalink-status');
    }
    ipcRenderer.on('echidnalink-status', (_event, value) => {
        notificationEchidnaConnecting.hidden = true;
        if (value == "1") {
            echidnalinkOn = true;
            labelConexion.classList.add("is-success");
            labelConexion.classList.remove("is-danger");            
            labelConexion.innerHTML = "Echidna conectado";         

        } else {
            echidnalinkOn = false;
            labelConexion.classList.add("is-danger");
            labelConexion.innerHTML = "Echidna desconectado"; 
            labelConexion.classList.remove("is-success");   
            if (value != "0") {
                echidnaHasBeenDisconnected.classList.add('is-active');
            } else {
                if(echidnaNotFound){
                    echidnaNotFound.classList.add('is-active');
                }    
            }
        }
    })

    ipcRenderer.on('switch-app', (_event, value) => {

        document.getElementById("blockApp").style.height = `${parseInt(0.85 * value.size[1])}px`;

        if (value['echidnalinkOn']) {
            labelConexion.classList.add("is-success");
            labelConexion.classList.remove("is-danger"); 
            labelConexion.innerHTML = "Echidna conectado"; 
        }

        if (value['echidnalinHaveBeenDisconnected']) {
            labelConexion.innerHTML = "Echidna desconectado";
        }

        if (value['app'] == 'scratch') {
            document.getElementById('iScratch').style.display = 'block';
            document.getElementById('iEditor').style.display = 'none';
        }

        if (value['app'] == 'lml') {
            document.getElementById('buttonScratch').disabled = true;
            document.getElementById('iScratch').style.display = 'block';
            document.getElementById('iScratch').classList.add('hidden-iframe');
            document.getElementById('iEditor').style.display = 'block';            
            setTimeout(() => {
                document.getElementById('iScratch').classList.remove('hidden-iframe');
                document.getElementById('iScratch').style.display = 'none';
                document.getElementById('buttonScratch').disabled = false;
            }, 2000);
        }
    })
});