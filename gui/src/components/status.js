import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { classMap } from 'lit/directives/class-map.js';

export class EchidnaMLStatus extends LitElement {

    static properties = {
        echidnaStatus: { type: String },
        echidnaBoardType: { type: String}
    }

    constructor() {
        super();
        this.echidnaStatus = 'not-found';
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

    .status-tag.is-searching::before {
        content: '';
        display: inline-block;
        width: 0.9em;
        height: 0.9em;
        margin-right: 0.55em;
        border-radius: 50%;
        border: 2px solid rgba(0, 0, 0, 0.35);
        border-top-color: rgba(0, 0, 0, 0.75);
        animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
        from { transform: rotate(0deg); }
        to   { transform: rotate(360deg); }
    }
</style>
<span
    id="labelConexion"
    class=${classMap({
        "status-tag": true,
        "is-danger": (this.echidnaStatus === 'not-found' || this.echidnaStatus === 'disconnected' || this.echidnaStatus === 'no-firmata'),
        "is-success": this.echidnaStatus === 'connected',
        "is-warning": this.echidnaStatus === 'searching',
        "is-searching": this.echidnaStatus === 'searching'
    })}>
        ${(this.echidnaStatus === 'searching')
            ? `${msg('searching ...')}`
            : ``
        }

        ${(this.echidnaStatus === 'disconnected')
            ? `${msg('disconnected')}`
            : ``
        }

        ${(this.echidnaStatus === 'not-found')
            ? `${msg('not found')}`
            : ``
        }

        ${(this.echidnaStatus === 'no-firmata')
            ? `${msg('no Firmata')}`
            : ``
        }

         ${(this.echidnaStatus === 'connected')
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
