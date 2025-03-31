import { LitElement, html } from 'lit'
import { msg, updateWhenLocaleChanges } from '@lit/localize';

export class EchidnaMLAppCard extends LitElement {

    static properties = {
        showEchidnaStatus: { type: Boolean },
        echidnaStatus: { type: Number },
        echidnaBoardType: { type: String },
        icon: { type: String },
        screen: { type: String },
        summary: { type: String },
        description: { type: String },
        buttonText: { type: String }
    }

    constructor() {
        super();
        this.showEchidnaStatus = false;
        this.echidnaStatus = 0;
        this.echidnaBoardType = 'black-i2c'
        this.icon = null;
        this.screen = null;
        this.summary = msg("Summary text")
        this.description = msg("Description text");
        this.buttonText = msg("Button text");
        updateWhenLocaleChanges(this);
    }

    changeScreen(screen) {
        console.log(screen);
        this.dispatchEvent(new CustomEvent('show-app', {
            bubbles: true,
            detail: screen
        }));
    }

    render() {
        return html`
<div class="card">
    <header class="card-header is-primary bg-color-echidna">
        <p class="card-header-title is-centered">
            <span class="color-blanco m-3">${this.summary}</span>
            <echidnaml-status 
            ?hidden=${!this.showEchidnaStatus} 
            echidnaStatus=${this.echidnaStatus} 
            echidnaBoardType=${this.echidnaBoardType}
            ></echidnaml-status>            
        </p>
        
    </header>
    <div @click="${() => { this.changeScreen(this.screen) }}" class="cursor-pointer card-image">                        
        <img width= "350" class="center" src="${this.icon}"
                alt="${msg('Code with EchidnaScratch')}">                        
    </div>
    <div class="card-content">
        <div class="content">
            ${this.description}
        </div>
    </div>


    <footer class="card-footer">
        <button @click="${() => { this.changeScreen(this.screen) }}" class="button bg-color-echidna is-rounded card-footer-item">
            <span class="icon">
                <i class="fa-solid fa-right-to-bracket"></i>
            </span>
            <span class="color-blanco">${this.buttonText}</span>
        </button>
    </footer>
</div>
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-app-card', EchidnaMLAppCard)
