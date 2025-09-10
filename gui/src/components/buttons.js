import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { classMap } from 'lit/directives/class-map.js';
import "./language-menu";
import "./ports-menu";

export class EchidnaMLButtons extends LitElement {

    static properties = {
        showLaunchButtons: { type: Boolean },
        connectingEchidna: { type: Boolean },
        activePort: { type: String }
    }

    constructor() {
        super();
        this.showLaunchButtons = false;
        this.connectingEchidna = false;
        this.activePort = localStorage.getItem('activePort', '');
        updateWhenLocaleChanges(this);
    }

    connectedCallback() {
        super.connectedCallback();

        window.electron.receive('echidnalink-active-port', port => {
            console.log("active port received");
            console.log(port);
            this.activePort = port;
            localStorage.setItem('activePort', port);
        });

        window.electron.receive('echidnalink-status', (value) => {
            console.log("status received");
            if (value == -1 || value == 0) {
                this.activePort = '';
                localStorage.setItem('activePort', '');
            }
            if (value == 1) {
                this.connectingEchidna = false;
            }
        });

        this.addEventListener('connectingEchidna', () => {
            this.connectingEchidna = true;
        })

    }

    exit() {
        localStorage.setItem('activePort', '');
        window.electron.send('exit', {
            title: msg('Confirm exit'),
            message: msg('Do you want to close the application?'),
            detail: msg('Unsaved changes will be lost.')
        });
    }

    openFrame(frame) {
        const event = new CustomEvent('show-app', {
            bubbles: true,
            composed: true,
            detail: frame
        });

        this.dispatchEvent(event);
    }

    render() {
        return html`
<div class="buttons">
${this.showLaunchButtons
                ? html`
    <button @click=${() => { this.openFrame('scratch') }} id="buttonScratch" class="button bg-color-echidna card-footer-item">
        <span class="icon">
            <i class="fa-solid fa-right-to-bracket"></i>
        </span>
        <span>EchidnaScratch</span>
    </button>
    <button @click=${() => { this.openFrame('learningml') }} id="buttonLML" class="button bg-color-lml card-footer-item">
        <span class="icon">
            <i class="fa-solid fa-right-to-bracket"></i>
        </span>
        <span>LearningML</span>
    </button> 
    `
                : html``
            }           

    <div class="field is-grouped">
        <p class="control">
            <button class="${classMap({ "button": true, "is-rounded": true, "is-loading": this.connectingEchidna })}" >
             ${this.activePort}<ports-menu></ports-menu>
            </button>
        </p>

        <p class="control">
            <button  class="button is-rounded" >
                <language-menu></language-menu>
            </button>
        </p> 

        <p class="control">
            <button @click="${this.exit}" id="buttonSalir" class="button is-rounded is-danger">
                <span class="icon">
                    <i class="fa-solid fa-right-to-bracket"></i>
                </span>
                <span class="color-blanco">${msg("Exit")}</span>
            </button>
        </p>
    </div>

</div>
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-buttons', EchidnaMLButtons);
