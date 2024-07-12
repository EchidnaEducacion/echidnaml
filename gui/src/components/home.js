import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import "./language-menu";


export class EchidnaMLHome extends LitElement {

    static properties = {
    }

    constructor() {
        super();
        updateWhenLocaleChanges(this);
    }

    render() {
        return html`

<language-menu></language-menu>

<div class="container is-fluid">
        <div class="box bg-color-gris">
            <div class="columns">
                <div class="column is-half">
                    <h1 class="title is-centered color-blanco">${msg("Welcome to EchidnaML")} (<span id="version"></span>)</h1>
                    <h2 class="subtitle is-centered color-blanco">EchidaScracth y LearningML en tu computadora</h2>
                </div>
                <div class="column">                                       
                    <div id="notificationEchidnaConnecting" class="notification bg-color-echidna">
                        Conectando con Echidna
                        <progress class="progress is-small is-dark" max="100">15%</progress>
                    </div>
                </div>
                <div class="column has-text-right is-one-fifth">
                    <button id="buttonSalir" class="button is-rounded is-danger">
                        <span class="icon">
                            <i class="fa-solid fa-right-to-bracket"></i>
                        </span>
                        <span class="color-blanco">Salir</span>
                    </button> 
                </div>
            </div>

        </div>

        <div class="columns">
            <div class="column">
                <div class="card">
                    <header class="card-header is-primary bg-color-echidna">
                        <p class="card-header-title is-centered">
                            <span class="color-blanco m-3">Programar con EchidnaScratch</span>
                            <span   id="labelConexion" class="tag is-medium is-danger">Echidna desconectado</span>
                        </p>
                        
                    </header>
                    <div id="imgScratch" class="cursor-pointer card-image">                        
                        <img width= "350" class="center" src="./images/Icono_Echidna_sc.png"
                                alt="Programar con EchidnaSratch">                        
                    </div>
                    <div class="card-content">
                        <div class="content">
                            Programa una aplicación con EchidnaScratch. Puedes usar todos los bloques de Scratch y,
                            además,
                            los bloques especiales para controlar la placa Echidna y los de LearningML para utilizar los
                            modelos de Inteligencia Artificial construidos con el editor de Machine Learning.

                        </div>
                    </div>


                    <footer class="card-footer">
                        <button id="buttonScratch" class="button bg-color-echidna is-rounded card-footer-item">
                            <span class="icon">
                                <i class="fa-solid fa-right-to-bracket"></i>
                            </span>
                            <span class="color-blanco">EchidnaScratch</span>
                        </button>
                    </footer>
                </div>
            </div>

            <div class="column">
                <div class="card">
                    <header class="card-header bg-color-lml">
                        <p class="card-header-title is-centered">
                            <span  class="color-blanco m-3">Modelos de Machine Learning</span> 
                        </p>
                    </header>
                    <div id="imgLML" class="cursor-pointer card-image">
                        <img width="350" class="center" src="./images/Icono_Echidna_ML.png" alt="Construir modelos con LearningML">
                    </div>
                    <div class="card-content">
                        <div class="content">
                            Construye modelos de Machine Learning capaces de reconocer textos, imágenes y conjuntos
                            numéricos. Además, con EchidnaScratch, puedes programar una aplicación que usa el modelo de
                            IA
                            que has construido. Incluso puedes combinarlo para controlar la
                            placa Echidna.
                        </div>
                    </div>

                    <footer class="card-footer">
                        <button id="buttonLML" class="button bg-color-lml is-rounded card-footer-item">
                            <span class="icon">
                                <i class="fa-solid fa-right-to-bracket"></i>
                            </span>
                            <span class="color-blanco">Abrir LearningML</span>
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

    <div id="echidnaNotFound" class="modal">
        <div class="modal-background"></div>
        <div class="modal-card">
            <header class="modal-card-head">
                <p class="modal-card-title">¡¡ATENCIÓN!!</p>
                <button id="buttonCloseEchidnaNotFound" class="delete" aria-label="close"></button>
            </header>
            <section class="modal-card-body">
                ¡Atención! No has conectado una placa Echidna al puerto USB. Puedes seguir usando LearningML y
                Scratch, pero los bloques Echidna no funcionarán. Para usar la placa debe conectarla 
                y reiniciar la aplicación.
            </section>
                        
        </div>
    </div>

    <div id="echidnaHasBeenDisconnected" class="modal">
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
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-home', EchidnaMLHome)
