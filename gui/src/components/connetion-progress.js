import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';



export class EchidnaMLConnectionProgress extends LitElement {

    static properties = {
        visible: { type: Boolean}
    }

    constructor() {
        super();
        this.visible = true;

        updateWhenLocaleChanges(this);
    }

    render() {
        return html`
 <div ?hidden=${!this.visible} id="notificationEchidnaConnecting" class="notification bg-color-echidna">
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
