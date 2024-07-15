import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { classMap } from 'lit/directives/class-map.js';

export class EchidnaMLModalMessage extends LitElement {

    static properties = {
        visible: { type: Boolean},
        summary: { type: String},
        description: { type: String},
    }

    constructor() {
        super();
        this.visible = false;
        this.summary = "HELLO!";
        this.description = "How are you?";
        updateWhenLocaleChanges(this);
    }

    render() {
        return html`
<div class="${classMap({ "modal": true, "is-active": this.visible })}">
    <div class="modal-background"></div>
    <div class="modal-card">
        <header class="modal-card-head">
            <p class="modal-card-title">${this.summary}</p>
            <button @click="${() => { this.visible = false }}" class="delete" aria-label="close"></button>
        </header>
        <section class="modal-card-body">
            ${msg(this.description)}
        </section>
                    
    </div>
</div>
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-modal-message', EchidnaMLModalMessage)
