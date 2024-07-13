import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { classMap } from 'lit/directives/class-map.js';
import pjson from '../../../package.json';
import "./language-menu";


export class EchidnaMLHome extends LitElement {

    static properties = {
        echidnaStatus: { type: Boolean },
        echidnaHasBeenDisconnectedModalVisible: { type: Boolean },
        echidnaNotFoundVisible: { type: Boolean },
        notificationEchidnaConnectingVisible: { type: Boolean }
    }

    constructor() {
        super();
        this.version = pjson.version;
        this.echidnaStatus = 0;
        this.echidnaHasBeenDisconnectedModalVisible = false;
        this.echidnaNotFoundVisible = false;
        this.notificationEchidnaConnectingVisible = true;
        updateWhenLocaleChanges(this);
    }

    connectedCallback() {
        super.connectedCallback();
        window.electron.receive('echidnalink-status', (value) => {
            this.echidnaStatus = value;
            if (value == -1) {
                this.echidnaHasBeenDisconnectedModalVisible = true;
            } else if (value == 0) {
                this.echidnaNotFoundVisible = true;
            }

            this.notificationEchidnaConnectingVisible = false;
        });

    }

    changeScreen(screen) {
        console.log(screen);
        this.dispatchEvent(new CustomEvent('show-app', {
            bubbles: true,
            detail: screen
        }));
    }

    exit() {
        window.electron.send('exit');
    }

    render() {
        return html`

<div class="container is-fluid">
        <div class="box bg-color-gris">
            <div class="columns">
                <div class="column is-half">
                    <h1 class="title is-centered color-blanco">${msg("Welcome to EchidnaML")} (<span id="version">${this.version}</span>)</h1>
                    <h2 class="subtitle is-centered color-blanco">${msg("EchidaScracth and LearningML in your computer")}</h2>
                </div>
                <div class="column">                                       
                    <div ?hidden=${!this.notificationEchidnaConnectingVisible} id="notificationEchidnaConnecting" class="notification bg-color-echidna">
                        ${msg("Connecting with echidna board")}
                        <progress class="progress is-small is-dark" max="100">15%</progress>
                    </div>
                </div>
                <div class="column has-text-right is-one-fifth">
                <button  class="button is-rounded" >
                    <language-menu></language-menu>
                </button>
                    <button @click="${this.exit}" id="buttonSalir" class="button is-rounded is-danger">
                        <span class="icon">
                            <i class="fa-solid fa-right-to-bracket"></i>
                        </span>
                        <span class="color-blanco">${msg("Exit")}</span>
                    </button>                     
                </div>
            </div>

        </div>

        <div class="columns">
            <div class="column">
                <div class="card">
                    <header class="card-header is-primary bg-color-echidna">
                        <p class="card-header-title is-centered">
                            <span class="color-blanco m-3">${msg("Code with EchidnaScratch")}</span>
                            <span 
                                id="labelConexion"
                                class=${classMap({ "tag": true, "is-medium": true, "is-danger": (this.echidnaStatus == 0 || this.echidnaStatus == -1), "is-success": this.echidnaStatus })}>
                                    ${(this.echidnaStatus == 0 || this.echidnaStatus == -1)
                ? msg('Echidna board disconnected')
                : msg('Echidna board connected')
            }
                            </span>
                        </p>
                        
                    </header>
                    <div @click="${() => { this.changeScreen('lml-scratch') }}" id="imgScratch" class="cursor-pointer card-image">                        
                        <img width= "350" class="center" src="./images/Icono_Echidna_sc.png"
                                alt="${msg('Code with EchidnaScratch')}">                        
                    </div>
                    <div class="card-content">
                        <div class="content">
                            ${msg(`Program an app with EchidnaScratch. You can use all the Scratch blocks and, In addition the special blocks to control the Echidna board and the LearningML blocks to use the Artificial Intelligence models built with the Machine Learning editor.`)}                            
                        </div>
                    </div>


                    <footer class="card-footer">
                        <button @click="${() => { this.changeScreen('lml-scratch') }}" id="buttonScratch" class="button bg-color-echidna is-rounded card-footer-item">
                            <span class="icon">
                                <i class="fa-solid fa-right-to-bracket"></i>
                            </span>
                            <span class="color-blanco">${msg('Open EchidnaScratch')}</span>
                        </button>
                    </footer>
                </div>
            </div>

            <div class="column">
                <div class="card">
                    <header class="card-header bg-color-lml">
                        <p class="card-header-title is-centered">
                            <span  class="color-blanco m-3">${msg("Machine Learning Models")}</span> 
                        </p>
                    </header>
                    <div @click="${() => { this.changeScreen('lml-editor') }}" id="imgLML" class="cursor-pointer card-image">
                        <img width="350" class="center" src="./images/Icono_Echidna_ML.png" alt="${msg('Build models with LearningML')}">
                    </div>
                    <div class="card-content">
                        <div class="content">
                            ${msg('Build machine learning models capable of recognizing text, images, and assemblies Numerical. In addition, with EchidnaScratch, you can program an application that uses the AI that you have built. You can even combine it to control the Echidna plaque.')}                            
                        </div>
                    </div>

                    <footer class="card-footer">
                        <button @click="${() => { this.changeScreen('lml-editor') }}" id="buttonLML" class="button bg-color-lml is-rounded card-footer-item">
                            <span class="icon">
                                <i class="fa-solid fa-right-to-bracket"></i>
                            </span>
                            <span class="color-blanco">${msg('Open LearningML')}</span>
                        </button>
                    </footer>
                </div>
            </div>

        </div>
        <div class="notification is-primary is-light">
            <div class="content has-text-centered">
                <p>
                    <strong>EchidnaML® </strong> copyright by <a target="_blank"
                        href="https://web.learningml.org">LearningML</a> and <a target="_blank"
                        href="https://echidna.es">Echidna Educación</a>. The source code is licensed
                    <a target="_blank" href="https://opensource.org/license/gpl-3-0">GNU GPL-3</a>.
                </p>
            </div>
        </div>
    </div>

    <div id="echidnaNotFound" class="${classMap({ "modal": true, "is-active": this.echidnaNotFoundVisible })}">
        <div class="modal-background"></div>
        <div class="modal-card">
            <header class="modal-card-head">
                <p class="modal-card-title">¡¡ATENCIÓN!!</p>
                <button @click="${() => { this.echidnaNotFoundVisible = false }}" id="buttonCloseEchidnaNotFound" class="delete" aria-label="close"></button>
            </header>
            <section class="modal-card-body">
                ${msg("Attention! You haven't connected an Echidna board to the USB port. You can continue to use LearningML and Scratch, but Echidna blocks won't work. To use the board you must connect it and restart the app.")}
            </section>
                        
        </div>
    </div>

    <div id="echidnaHasBeenDisconnected" class="${classMap({ "modal": true, "is-active": this.echidnaHasBeenDisconnectedModalVisible })}">
        <div class="modal-background"></div>
        <div class="modal-card">
            <header class="modal-card-head">
                <p class="modal-card-title">¡¡ATENCIÓN!!</p>
                <button @click="${() => { this.echidnaHasBeenDisconnectedModalVisible = false; }}" id="buttonCloseEchidnaHasBeenDisconnected" class="delete" aria-label="close"></button>
            </header>
            <section class="modal-card-body">
                ${msg("Attention! The board has been disconnected. You can continue to use LearningML and Scratch, but Echidna blocks won't work. To use the board again you must reconnect it and restart the app.")}
            </section>
                        
        </div>
    </div>
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-home', EchidnaMLHome)
