import { LitElement, html } from 'lit'


export class EchidnaMLFooter extends LitElement {

    static properties = {
    }

    constructor() {
        super();
    }

    render() {
        return html`
<div class="notification is-primary is-light">
    <div class="content has-text-centered">
        <p>
            <strong>EchidnaML® </strong> copyright by <a target="_blank"
                href="https://web.learningml.org">LearningML</a> and <a target="_blank"
                href="https://echidna.es">Echidna Educación</a>. The source code is licensed
            <a target="_blank" href="https://opensource.org/license/gpl-3-0">GNU GPL-3</a>.
        </p>
    </div>
</div>
    `
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-footer', EchidnaMLFooter)
