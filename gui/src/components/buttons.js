import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import "./language-menu";

export class EchidnaMLButtons extends LitElement {

    static properties = {
        showLaunchButtons: { type: Boolean }
    }

    constructor() {
        super();
        this.showLaunchButtons = false;
        updateWhenLocaleChanges(this);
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

    showHelp() {
        const event = new CustomEvent('show-help', {
            bubbles: true,
            composed: true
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
            <button  class="button is-rounded" >
                <language-menu></language-menu>
            </button>
        </p>

        <p class="control">
            <button @click="${this.showHelp}" id="buttonHelp" class="button is-rounded is-info">
                <span class="icon">
                    <i class="fa-solid fa-circle-question"></i>
                </span>
                <span class="color-blanco">${msg("Help")}</span>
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
