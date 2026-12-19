import { isWeb } from '../hardware/platform.js';
import { LitElement, html, css } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { classMap } from 'lit/directives/class-map.js';

export class EchidnaMLModalSuccess extends LitElement {

    static properties = {
        name: { type: String },
        visible: { type: Number },
        summary: { type: String },
        description: { type: String },
        boardType: { type: String },
        autoCloseTime: { type: Number }
    }

    static styles = css`
        .modal-card-head-success {
            background-color: #48c78e;
            border-bottom: 1px solid #dbdbdb;
            border-top-left-radius: 6px;
            border-top-right-radius: 6px;
            display: flex;
            flex-shrink: 0;
            justify-content: flex-start;
            padding: 20px;
            position: relative;
        }

        .modal-card-title-success {
            color: #fff;
            flex-grow: 1;
            flex-shrink: 0;
            font-size: 1.5rem;
            line-height: 1;
            font-weight: 600;
        }

        .modal-card-body-success {
            background-color: #effaf5;
            flex-grow: 1;
            flex-shrink: 1;
            overflow: auto;
            padding: 20px;
            text-align: center;
        }

        .success-icon {
            font-size: 4rem;
            color: #48c78e;
            margin-bottom: 1rem;
        }

        .board-type-badge {
            display: inline-block;
            background-color: #48c78e;
            color: white;
            padding: 0.5rem 1rem;
            border-radius: 20px;
            font-weight: 600;
            font-size: 1.1rem;
            margin-top: 0.5rem;
        }

        .description-text {
            color: #257953;
            font-size: 1.1rem;
            margin-bottom: 1rem;
        }

        .delete-success {
            background-color: rgba(255, 255, 255, 0.3);
        }

        .delete-success:hover {
            background-color: rgba(255, 255, 255, 0.5);
        }
    `;

    constructor() {
        super();
        this.name = "";
        this.visible = 0;
        this.summary = "";
        this.description = "";
        this.boardType = "black-i2c";
        this.autoCloseTime = 2000;
        this._autoCloseTimer = null;
        updateWhenLocaleChanges(this);
    }

    updated(changedProperties) {
        if (changedProperties.has('visible')) {
            if (this.visible === 1) {
                this._startAutoCloseTimer();
            } else {
                this._clearAutoCloseTimer();
            }
        }
    }

    _startAutoCloseTimer() {
        this._clearAutoCloseTimer();
        this._autoCloseTimer = setTimeout(() => {
            this.closeModal();
        }, this.autoCloseTime);
    }

    _clearAutoCloseTimer() {
        if (this._autoCloseTimer) {
            clearTimeout(this._autoCloseTimer);
            this._autoCloseTimer = null;
        }
    }

    closeModal() {
        this._clearAutoCloseTimer();
        this.visible = 0;
        const event = new CustomEvent('modal-closed', {
            bubbles: true,
            composed: true,
            detail: this.name
        });
        this.dispatchEvent(event);
    }

    getBoardTypeDisplay() {
        if (this.boardType === 'black-i2c') {
            return 'Echidna Black (I2C)';
        } else if (this.boardType === 'black') {
            return 'Echidna Black';
        }
        return this.boardType;
    }

    render() {
        return html`
<link rel="stylesheet" href=${isWeb ? "./styles/lmlstyles.css" : "https://cdn.jsdelivr.net/npm/bulma@0.9.4/css/bulma.min.css"}>
<div class="${classMap({ "modal": true, "is-active": this.visible == 1 })}">
    <div class="modal-background" @click="${this.closeModal}"></div>
    <div class="modal-card">
        <header class="modal-card-head-success">
            <p class="modal-card-title-success">${this.summary}</p>
            <button @click="${this.closeModal}" class="delete delete-success" aria-label="close"></button>
        </header>
        <section class="modal-card-body-success">
            <div class="success-icon">
                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
            </div>
            <p class="description-text">${this.description}</p>
            <div class="board-type-badge">
                ${this.getBoardTypeDisplay()}
            </div>
        </section>
    </div>
</div>
        `;
    }
}

window.customElements.define('echidnaml-modal-success', EchidnaMLModalSuccess);
