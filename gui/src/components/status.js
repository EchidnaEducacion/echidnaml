import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { classMap } from 'lit/directives/class-map.js';

export class EchidnaMLStatus extends LitElement {

    static properties = {
        echidnaStatus: { type: Number },
        echidnaBoardType: { type: String}
    }

    constructor() {
        super();
        this.echidnaStatus = 0;
        this.echidnaBoardType = "black-i2c"
        updateWhenLocaleChanges(this);
    }

    render() {
        return html`
<style>
    .status-tag {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 2.5em;
        padding: 0 1em;
        font-size: 1rem;
        line-height: 1.5;
        border-radius: 9999px;
        font-weight: 400;
        white-space: nowrap;
    }

    .status-tag.is-danger {
        background-color: #f14668;
        color: #fff;
    }

    .status-tag.is-success {
        background-color: #48c78e;
        color: #fff;
    }

    .status-tag.is-warning {
        background-color: #ffe08a;
        color: rgba(0, 0, 0, 0.7);
    }
</style>
<span
    id="labelConexion"
    class=${classMap({
        "status-tag": true,
        "is-danger": (this.echidnaStatus == 0 || this.echidnaStatus == -1 || this.echidnaStatus == -3),
        "is-success": this.echidnaStatus == 1,
        "is-warning": this.echidnaStatus == -2
    })}>
        ${(this.echidnaStatus == -2)
            ? `${msg('searching ...')}`
            : ``
        }

        ${(this.echidnaStatus == -1)
            ? `${msg('disconnected')}`
            : ``
        }

        ${(this.echidnaStatus == 0)
            ? `${msg('not found')}`
            : ``
        }

        ${(this.echidnaStatus == -3)
            ? `${msg('no Firmata')}`
            : ``
        }

         ${(this.echidnaStatus == 1)
            ? `${this.echidnaBoardType} ${msg('connected')}`
            : ``
        }
</span>
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-status', EchidnaMLStatus);
