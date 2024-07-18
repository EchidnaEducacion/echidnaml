import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { classMap } from 'lit/directives/class-map.js';

export class EchidnaMLModalMessage extends LitElement {

    static properties = {
        name: {type: String},
        visible: { type: Number},
        summary: { type: String},
        description: { type: String},
    }

    constructor() {
        super();
        this.name = "";
        this.visible = 0;
        this.summary = msg("HELLO!");
        this.description = msg("How are you?");
        updateWhenLocaleChanges(this);
    }

    closeModal(){
        this.visible = 0
        const event = new CustomEvent('modal-closed', {
            bubbles: true,
            composed: true,
            detail: this.name
        });

        this.dispatchEvent(event);
    }

    render() {
        return html`
<div class="${classMap({ "modal": true, "is-active": this.visible == 1 })}">
    <div class="modal-background"></div>
    <div class="modal-card">
        <header class="modal-card-head">
            <p class="modal-card-title">${this.summary}</p>
            <button @click="${ this.closeModal }" class="delete" aria-label="close"></button>
        </header>
        <section class="modal-card-body">
            ${this.description}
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
