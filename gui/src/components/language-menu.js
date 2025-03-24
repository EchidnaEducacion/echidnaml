import { LitElement, html } from 'lit';
import { getLocale, setLocaleFromUrl } from './localization.js';
import { allLocales } from '../generated/locale-codes.js';
import { updateWhenLocaleChanges } from '@lit/localize';

const localeNames = {
  'es': 'Español',
  'en': 'English',
  'ca': 'Catalá',
  'gl': 'Galego',
  'eu': 'Euskara',
  'it': 'Italiano',
  'de': 'Deutsch',
  'el': 'Ελληνικά',
  'pt': 'Português',
  'nl': 'Nederlands'
};

export class LanguageMenu extends LitElement {

  constructor() {
    super();    
    updateWhenLocaleChanges(this);
  }

  localeChanged(event) {
    const newLocale = event.target.getAttribute('locale');
    if (newLocale !== getLocale()) {
        const url = new URL(window.location.href);
        url.searchParams.set('locale', newLocale);
        window.history.pushState(null, '', url.toString());
        setLocaleFromUrl();

        this.dispatchEvent(new CustomEvent('locale-changed', {
          bubbles: true,
          detail: newLocale
      }));
    }
}

  render() {

    return html`
<div class="navbar-item has-dropdown is-hoverable">
    <a class="navbar-link">
      <span class="icon">
        <i class="fa-solid fa-globe"></i>
      </span>
    </a>

    <div class="navbar-dropdown">
       
        ${allLocales.map(
            (locale) => html`<a class="navbar-item" @click=${this.localeChanged} locale=${locale}>
              ${localeNames[locale]}
              </a>`
        )}
      
        
    </div>
</div>
    `
  }

  createRenderRoot() {
    return this;
  }
}

window.customElements.define('language-menu', LanguageMenu);
