import { LitElement, html } from 'lit';
import { updateWhenLocaleChanges } from '@lit/localize';


export class PortsMenu extends LitElement {

  static properties = {
    ports: { type: Array }
  }

  constructor() {
    super();
    this.ports = [];    
    updateWhenLocaleChanges(this);
  }

  connectedCallback() {
    super.connectedCallback();

    window.electron.receive('echidnalink-ports', ports => {
      console.log("ports received");
      this.ports = ports.map(p => p['path'] );
    });
    
  }

  changePort(port){
    console.log("Función changePort");
    console.log(port);
    const event = new CustomEvent('port-change-requested', {
      bubbles: true,
      composed: true,
      detail: { port }
    });
    this.dispatchEvent(event);
  }


  render() {

    return html`
<div class="navbar-item has-dropdown is-hoverable">
    <a class="navbar-link">
      <span class="icon">
        <i class="fa-solid fa-brands fa-usb"></i>
      </span>
    </a>

    <div class="navbar-dropdown">
       
        ${this.ports.map(
      (port) => html`<a @click=${() => this.changePort(port)} class="navbar-item">
              ${port}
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

window.customElements.define('ports-menu', PortsMenu);
