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
<span 
    id="labelConexion"
    class=${classMap({ "tag": true, "is-medium": true, "is-danger": (this.echidnaStatus == 0 || this.echidnaStatus == -1), "is-success": this.echidnaStatus })}>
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
