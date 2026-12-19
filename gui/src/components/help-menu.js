import { isWeb } from '../hardware/platform.js';
import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';

export class HelpMenu extends LitElement {

    constructor() {
        super();
        updateWhenLocaleChanges(this);
    }

    openHelp() {
        if (isWeb) window.open('./help/index.html', '_blank', 'noopener');
        else window.electron.send('open-help', 'help');
    }

    openManual() {
        if (isWeb) window.open('https://rea.echidna.es/manual', '_blank', 'noopener');
        else window.electron.send('open-help', 'manual');
    }

    render() {
        return html`
<div class="navbar-item has-dropdown is-hoverable">
    <a class="navbar-link">
        <span class="icon">
            <i class="fa-solid fa-circle-question"></i>
        </span>
    </a>

    <div class="navbar-dropdown">
        <a class="navbar-item" @click=${this.openHelp}>
            ${msg("Help")}
        </a>
        <a class="navbar-item" @click=${this.openManual}>
            ${msg("Manual")}
        </a>
    </div>
</div>
        `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('help-menu', HelpMenu);
