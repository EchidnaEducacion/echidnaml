import { LitElement, html, css } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { classMap } from 'lit/directives/class-map.js';

export class EchidnaMLConnectionProgress extends LitElement {

    static properties = {
        visible: { type: Number }
    }

    constructor() {
        super();
        this.visible = 1;

        updateWhenLocaleChanges(this);
    }

    render() {
        return html`
 <div id="notificationEchidnaConnecting" class="${classMap({"notification": true, "bg-color-echidna": true, "oculto": this.visible == 0})}" >
    ${msg("Connecting with echidna board")}
    <progress class="progress is-small is-dark" max="100">15%</progress>
</div>
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-connection-progress', EchidnaMLConnectionProgress);
