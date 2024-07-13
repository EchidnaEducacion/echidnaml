import { LitElement, html } from 'lit';
import "./home";
import "./app";

export class EchidnaMLGUI extends LitElement {

    static properties = {
        screen: { type: String }
    }
    
    constructor() {        
        super();
        this.screen = 'home';
    }

    connectedCallback() {
        super.connectedCallback();

        const url = new URL(window.location.href);
        const params = new URLSearchParams(url.search);
        const screen = params.get('screen');
        this.screen = screen;

        this.addEventListener("show-app", e => {            
            this.screen = 'app';
        });
    }

    render() {
        if (this.screen == 'home') {
            return html`<echidnaml-home></echidnaml-home>`
        }

        if (this.screen == 'app') {
            return html`<echidnaml-app></echidnaml-app>`
        }

        return html`<echidnaml-home></echidnaml-home>`;
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-gui', EchidnaMLGUI)
