import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { classMap } from 'lit/directives/class-map.js';

export class EchidnaMLStatus extends LitElement {

    static properties = {
        echidnaStatus: { type: Number }
    }

    constructor() {
        super();
        this.echidnaStatus = 0;
        updateWhenLocaleChanges(this);
    }

    render() {
        return html`
<span 
    id="labelConexion"
    class=${classMap({ "tag": true, "is-medium": true, "is-danger": (this.echidnaStatus == 0 || this.echidnaStatus == -1), "is-success": this.echidnaStatus })}>
        ${(this.echidnaStatus == 0 || this.echidnaStatus == -1)
        ? msg('Echidna board disconnected')
        : msg('Echidna board connected')
}
</span>
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-status', EchidnaMLStatus);
