import { LitElement, html } from 'lit';
import { updateWhenLocaleChanges } from '@lit/localize';
import { getLocale } from './localization';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { marked } from 'marked';

export class EchidnaMLHelpScreen extends LitElement {

    static properties = {
        helpContent: { type: String },
        currentLocale: { type: String }
    }

    constructor() {
        super();
        this.helpContent = '';
        this.currentLocale = getLocale();
        updateWhenLocaleChanges(this);
        this.loadHelpContent();
    }

    updated(changedProperties) {
        // Detectar cambio de locale
        const newLocale = getLocale();
        if (this.currentLocale !== newLocale) {
            console.log(`Locale changed from ${this.currentLocale} to ${newLocale}, reloading help content`);
            this.currentLocale = newLocale;
            this.loadHelpContent();
        }
    }

    async loadHelpContent() {
        try {
            // Obtener el locale actual
            const locale = getLocale();

            // Intentar cargar el archivo específico del idioma
            let response = await fetch(`./doc/help.${locale}.md`);

            // Si no existe, intentar con inglés por defecto
            if (!response.ok) {
                console.warn(`Help file for locale '${locale}' not found, falling back to English`);
                response = await fetch('./doc/help.en.md');
            }

            // Si tampoco existe inglés, usar español
            if (!response.ok) {
                console.warn('English help file not found, falling back to Spanish');
                response = await fetch('./doc/help.es.md');
            }

            if (response.ok) {
                const markdown = await response.text();
                this.helpContent = await marked.parse(markdown);
            } else {
                throw new Error('No help file found');
            }
        } catch (error) {
            console.error('Error loading help content:', error);
            this.helpContent = '<h1>Error</h1><p>No se pudo cargar el contenido de ayuda.</p>';
        }
    }

    render() {
        return html`
<div class="container is-fluid" style="height: 100vh; display: flex; flex-direction: column;">
    <div class="box" style="flex: 1; overflow-y: auto;">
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
