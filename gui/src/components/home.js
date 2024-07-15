import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import pjson from '../../../package.json';
import "./buttons";
import "./footer";
import "./status";
import "./connetion-progress";
import "./app-card";
import "./modal-message";


export class EchidnaMLHome extends LitElement {

    static properties = {
        echidnaStatus: { type: Number },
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

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-home', EchidnaMLHome)
