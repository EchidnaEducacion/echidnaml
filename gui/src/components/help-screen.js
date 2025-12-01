import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { marked } from 'marked';

export class EchidnaMLHelpScreen extends LitElement {

    static properties = {
        helpContent: { type: String }
    }

    constructor() {
        super();
        this.helpContent = '';
        updateWhenLocaleChanges(this);
        this.loadHelpContent();
    }

    async loadHelpContent() {
        try {
            const response = await fetch('./doc/help.md');
            const markdown = await response.text();
            this.helpContent = await marked.parse(markdown);
        } catch (error) {
            console.error('Error loading help content:', error);
            this.helpContent = '<h1>Error</h1><p>No se pudo cargar el contenido de ayuda.</p>';
        }
    }

    goBack() {
        const event = new CustomEvent('close-help', {
            bubbles: true,
            composed: true
        });

        this.dispatchEvent(event);
    }

    render() {
        return html`
<div class="container is-fluid" style="height: 100vh; display: flex; flex-direction: column;">
    <div class="box bg-color-gris" style="flex-shrink: 0;">
        <div class="columns is-vcentered">
            <div class="column">
                <h1 class="title color-blanco">${msg("Help")}</h1>
            </div>
            <div class="column is-narrow">
                <button @click="${this.goBack}" class="button is-rounded is-info">
                    <span class="icon">
                        <i class="fa-solid fa-arrow-left"></i>
                    </span>
                    <span>${msg("Back")}</span>
                </button>
            </div>
        </div>
    </div>

    <div class="box" style="flex: 1; overflow-y: auto; margin-top: 1rem;">
        <div class="content">
            ${unsafeHTML(this.helpContent)}
        </div>
    </div>
</div>
        `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-help-screen', EchidnaMLHelpScreen);
