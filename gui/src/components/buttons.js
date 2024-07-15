import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import "./language-menu";

export class EchidnaMLButtons extends LitElement {

    static properties = {
    }

    constructor() {
        super();
        updateWhenLocaleChanges(this);
    }

    exit() {
        window.electron.send('exit');
    }

    render() {
        return html`
 <button  class="button is-rounded" >
    <language-menu></language-menu>
</button>
<button @click="${this.exit}" id="buttonSalir" class="button is-rounded is-danger">
    <span class="icon">
        <i class="fa-solid fa-right-to-bracket"></i>
    </span>
    <span class="color-blanco">${msg("Exit")}</span>
</button>                     

    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-buttons', EchidnaMLButtons);
