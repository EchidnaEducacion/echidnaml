import { LitElement, html } from 'lit';

export class EchidnaMLHelpScreen extends LitElement {

    render() {
        return html`
<div style="height: 100vh; display: flex; flex-direction: column;">
    <iframe
        src="./help/index.html"
        style="flex: 1; width: 100%; border: none;"
        title="Ayuda EchidnaML">
    </iframe>
</div>
        `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-help-screen', EchidnaMLHelpScreen);
