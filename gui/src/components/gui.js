import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import pjson from '../../../package.json';
import "./buttons";
import "./footer";
import "./status";
import "./connetion-progress";
import "./app-card";
import "./modal-message";

export class EchidnaMLGUI extends LitElement {

    static properties = {
        screen: { type: String },
        echidnaStatus: { type: Number },
        echidnaHasBeenDisconnectedModalVisible: { type: Boolean },
        echidnaNotFoundVisible: { type: Boolean },
        notificationEchidnaConnectingVisible: { type: Boolean }
    }

    constructor() {
        super();
        this.screen = 'home';
        this.version = pjson.version;
        this.echidnaStatus = null;
        this.echidnaHasBeenDisconnectedModalVisible = false;
        this.echidnaNotFoundVisible = false;
        this.notificationEchidnaConnectingVisible = true;
        updateWhenLocaleChanges(this);
    }

    connectedCallback() {
        super.connectedCallback();

        const url = new URL(window.location.href);
        const params = new URLSearchParams(url.search);
        const screen = params.get('screen');
        this.screen = screen;

        this.addEventListener("show-app", e => {
            this.screen = 'app';
        });

        window.electron.receive('echidnalink-status', (value) => {
            console.log("status received");
            this.echidnaStatus = value;
            if (value == -1) {
                this.echidnaHasBeenDisconnectedModalVisible = true;
            } else if (value == 0) {
                this.echidnaNotFoundVisible = true;
            }
            
            this.notificationEchidnaConnectingVisible = false;
        });
    }

    homeTemplate() {
        return html`        
<div class="container is-fluid">
        <div class="box bg-color-gris">
            <div class="columns">
                <div class="column is-two-fifths">
                    <h1 class="title is-centered color-blanco">${msg("Welcome to EchidnaML")} (<span id="version">${this.version}</span>)</h1>
                    <h2 class="subtitle is-centered color-blanco">${msg("EchidaScracth and LearningML in your computer")}</h2>
                </div>
                <div class="column">                                       
                    <echidnaml-connection-progress ?visible=${this.notificationEchidnaConnectingVisible}>
                    </echidnaml-connection-progress>
                </div>                
                <div class="column has-text-right is-one-fifth">                    
                    <echidnaml-buttons></echidnaml-buttons>                     
                </div>
            </div>

        </div>

        <div class="columns">
            <div class="column">
                <echidnaml-app-card
                    ?showEchidnaStatus=${true},
                    echidnaStatus=${this.echidnaStatus}
                    icon="./images/Icono_Echidna_sc.png"
                    screen="scratch"
                    summary="Code with EchidnaScratch"
                    description="Program an app with EchidnaScratch. You can use all the Scratch blocks and, In addition the special blocks to control the Echidna board and the LearningML blocks to use the Artificial Intelligence models built with the Machine Learning editor."
                    buttonText="Open EchidnaScratch"
                    >
                </echidnaml-app-card>               
            </div>
            <div class="column">
                <echidnaml-app-card                    
                    icon="./images/Icono_Echidna_ML.png"
                    screen="lml"
                    summary="Machine Learning Models"
                    description="Build machine learning models capable of recognizing text, images, and assemblies Numerical. In addition, with EchidnaScratch, you can program an application that uses the AI that you have built. You can even combine it to control the Echidna plaque."
                    buttonText="Open LearningML"
                    >
                </echidnaml-app-card>
                
            </div>

        </div>
        <echidnaml-footer></echidnaml-footer>
    </div>

    <echidnaml-modal-message
        ?visible=${this.echidnaNotFoundVisible}
        summary="${msg('Attention!')}",
        description="${msg('Attention! You haven\'t connected an Echidna board to the USB port. You can continue to use LearningML and Scratch, but Echidna blocks won\'t work. To use the board you must connect it and restart the app.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-message
        ?visible=${this.echidnaHasBeenDisconnectedModalVisible}
        summary="${msg('Attention!')}",
        description="${msg('Attention! The board has been disconnected. You can continue to use LearningML and Scratch, but Echidna blocks won\'t work. To use the board again you must reconnect it and restart the app.')}"
    >
    </echidnaml-modal-message>
    `
    }

    appTemplate() {
        return html`
<div class="container is-fluid">

    <div id="notificationEchidnaConnecting" class="notification bg-color-echidna">
        Conectando con Echidna
        <progress class="progress is-small is-dark" max="100">15%</progress>
    </div>
    <div class="block mt-2 is-flex-direction-column is-justify-content-center">
        <div class="buttons">
            <span id="labelConexion" class="tag is-danger is-medium m-2">Echidna desconectado</span>
            <button id="buttonSalir" class="button is-rounded is-danger">
                <span class="icon">
                    <i class="fa-solid fa-right-to-bracket"></i>
                </span>
                <span class="color-blanco">Salir</span>
            </button> 
            <button id="buttonScratch" class="button bg-color-echidna card-footer-item">
                <span class="icon">
                    <i class="fa-solid fa-right-to-bracket"></i>
                </span>
                <span>EchidnaScratch</span>
            </button>
            <button id="buttonLML" class="button bg-color-lml card-footer-item">
                <span class="icon">
                    <i class="fa-solid fa-right-to-bracket"></i>
                </span>
                <span>LearningML</span>
            </button>

        </div>
    </div>

    <div id="blockApp" class="block">
        <iframe title="scratch" id="iScratch" allow="camera" src="http://localhost:12653/scratch"
            style="width:100%; height:100%; border: none; float: left;"></iframe>
        <iframe title="lml" id="iEditor" allow="camera" src="http://localhost:12653/editor"
            style="display: none; width:100%; height:100%; border: none; float: left;"></iframe>
    </div>

    <div id="echidnaHasBeenDisconnected" hidden class="modal">
        <div class="modal-background"></div>
        <div class="modal-card">
            <header class="modal-card-head">
                <p class="modal-card-title">¡¡ATENCIÓN!!</p>
                <button id="buttonCloseEchidnaHasBeenDisconnected" class="delete" aria-label="close"></button>
            </header>
            <section class="modal-card-body">
                ¡Atención! La placa se ha desconectado. Puedes seguir usando LearningML y
                    Scratch, pero los bloques Echidna no funcionarán. Para usar la placa de nuevo debes
                    volver a conectar la placa y reiniciar la aplicación.
            </section>
                        
        </div>
    </div>
    <!-- <div class="block">
        <div class="notification is-primary is-light">
            <div class="content has-text-centered">
                <p>
                    <strong>EchidnaML® </strong> copyright by <a target="_blank"
                        href="https://web.learningml.org">LearningML</a> and <a target="_blank"
                        href="https://echidna.es">Echidna Educación</a>. The source code is licensed
                    <a target="_blank" href="https://opensource.org/license/agpl-v3/">GNU Affero GPL</a>.
                </p>
            </div>
        </div>
    </div>     -->

    
</div>        
        `
    }

    render() {
        if (this.screen == 'app') {
            return this.appTemplate();
        }

        return this.homeTemplate();
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-gui', EchidnaMLGUI)
