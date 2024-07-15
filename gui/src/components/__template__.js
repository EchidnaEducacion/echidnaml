import { LitElement, html } from 'lit'


export class EchidnaMLApp extends LitElement {

    static properties = {
    }

    constructor() {
        super()
    }

    render() {
        return html`
<h1>APP</h1>
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-app', EchidnaMLApp)
