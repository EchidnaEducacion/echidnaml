import { appUrl, isWeb } from '../hardware/platform.js';
import { LitElement, html } from 'lit';
import { msg, updateWhenLocaleChanges } from '@lit/localize';
import { setLocale, setLocaleFromUrl } from './localization';
import pjson from '../../../package.json';
import "./buttons";
import "./footer";
import "./status";
import "./ports-menu";
import "./app-card";
import "./modal-message";
import "./modal-success";
import "./loading-spinner";
import { classMap } from 'lit/directives/class-map.js';
import "./camera-menu";
import "./help-screen";
import { BoardController } from '../controllers/BoardController';
import { CameraController } from '../controllers/CameraController';

export class EchidnaMLGUI extends LitElement {

    static properties = {
        screen: { type: String },
        scratchVisible: { type: Boolean },
        locale: { type: String },
        changePortModalVisible: { type: Boolean },
        pendingPort: { type: String },
        changeLocaleModalVisible: { type: Boolean },
        pendingLocale: { type: String },
        showButtonFirmata: { type: Boolean }
    }

    constructor() {
        super();
        this.board = new BoardController(this);
        this.camera = new CameraController(this);

        this.screen = 'home';
        this.version = pjson.version;
        this.scratchVisible = true;
        this.locale = 'es';
        this.changePortModalVisible = false;
        this.pendingPort = '';
        this.changeLocaleModalVisible = false;
        this.pendingLocale = '';
        this.uploadingFirmata = false;
        this.showButtonFirmata = (typeof window !== 'undefined' && window.electron && window.electron.env)
            ? window.electron.env.SHOW_BUTTON_FIRMATA
            : false;
        this.successModalTime = (typeof window !== 'undefined' && window.electron && window.electron.env)
            ? window.electron.env.SUCCESS_CONECTION_MODAL_TIME
            : 2000;
        this.scratchIframeReady = false;
        this.editorIframeReady = false;
        this.handleIframeLoad = this.handleIframeLoad.bind(this);
        updateWhenLocaleChanges(this);
    }

    connectedCallback() {
        super.connectedCallback();

        // Establecer el título de la ventana con la versión
        document.title = `EchidnaML ${this.version}`;

        // Leer el parámetro screen y locale de la URL inmediatamente
        const url = new URL(window.location.href);
        const params = new URLSearchParams(url.search);
        const screenParam = params.get('screen');
        const appParam = params.get('app');
        const localeParam = params.get('locale');

        if (screenParam) {
            this.screen = screenParam;
        }

        // Establecer qué app mostrar si entramos directamente a screen=app
        if (appParam === 'scratch') {
            this.scratchVisible = true;
        } else if (appParam === 'learningml') {
            this.scratchVisible = false;
        }

        // Establecer el locale con prioridad: URL > localStorage > 'es' por defecto
        const savedLocale = (typeof window !== 'undefined' && window.localStorage)
            ? window.localStorage.getItem('selectedLocale')
            : null;
        const localeToUse = localeParam || savedLocale || 'es';
        setLocale(localeToUse);
        this.locale = localeToUse;

        // Se toma la medida de la pantalla solo cuando el DOM está completamente cargado
        window.electron?.receive('ready-to-measure', () => {
            this.windowHeight = `${parseInt(0.90 * window.innerHeight)}px`;

            console.log(this.windowHeight);

        })



        this.addEventListener("show-app", event => {
            this.screen = 'app';
            this.scratchVisible = event.detail == 'scratch';
        });

        this.addEventListener("modal-closed", event => {
            if (event.detail == 'echidnaNotFound') {
                this.echidnaNotFoundVisible = 0;
            }

            if (event.detail == 'echidnaHasBeenDisconnected') {
                this.echidnaHasBeenDisconnectedModalVisible = 0;
            }
        });

        this.addEventListener("locale-changed", event => {
            this.locale = event.detail;
            this.requestUpdate();
        });

        this.addEventListener('port-change-requested', event => {
            if (!event.detail || !event.detail.port) {
                return;
            }
            this.pendingPort = event.detail.port;
            this.changePortModalVisible = true;
        });

        this.addEventListener('camera-selected', event => {
            if (!event.detail) {
                return;
            }
            this.camera.applySelection(event.detail);
        });

        this.addEventListener('camera-selector-visibility-changed', event => {
            if (event.detail && event.detail.shouldShow !== undefined) {
                this.camera.shouldShowSelector = event.detail.shouldShow;
                this.requestUpdate();
            }
        });

        this.addEventListener('locale-change-requested', event => {
            if (!event.detail) {
                return;
            }
            this.pendingLocale = event.detail;
            this.changeLocaleModalVisible = true;
        });

    }

    uploadFirmata() {
        this.board.uploadFirmata();
    }

    cancelPortChange() {
        this.changePortModalVisible = false;
        this.pendingPort = '';
    }

    confirmPortChange() {
        if (!this.pendingPort) {
            this.changePortModalVisible = false;
            this.pendingPort = '';
            return;
        }
        this.board.confirmPortChange(this.pendingPort);
        this.changePortModalVisible = false;
        this.pendingPort = '';
    }

    cancelLocaleChange() {
        this.changeLocaleModalVisible = false;
        this.pendingLocale = '';
    }

    confirmLocaleChange() {
        if (!this.pendingLocale) {
            this.changeLocaleModalVisible = false;
            this.pendingLocale = '';
            return;
        }
        const url = new URL(window.location.href);
        url.searchParams.set('locale', this.pendingLocale);
        window.history.pushState(null, '', url.toString());
        setLocaleFromUrl();
        this.dispatchEvent(new CustomEvent('locale-changed', {
            detail: this.pendingLocale
        }));

        // Notificar al proceso principal del cambio de idioma
        if (window.electron?.send) {
            window.electron.send('locale-changed', this.pendingLocale);
        }

        // Guardar el locale seleccionado en localStorage para persistencia
        if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('selectedLocale', this.pendingLocale);
        }

        this.changeLocaleModalVisible = false;
        this.pendingLocale = '';
    }

    confirmLocaleChange() {
        if (!this.pendingLocale) {
            this.changeLocaleModalVisible = false;
            this.pendingLocale = '';
            return;
        }
        const url = new URL(window.location.href);
        url.searchParams.set('locale', this.pendingLocale);
        window.history.pushState(null, '', url.toString());
        setLocaleFromUrl();
        this.dispatchEvent(new CustomEvent('locale-changed', {
            detail: this.pendingLocale
        }));

        // Notificar al proceso principal del cambio de idioma
        if (window.electron?.send) {
            window.electron.send('locale-changed', this.pendingLocale);
        }

        // Guardar el locale seleccionado en localStorage para persistencia
        if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('selectedLocale', this.pendingLocale);
        }

        this.changeLocaleModalVisible = false;
        this.pendingLocale = '';
    }

    renderChangePortModal() {
        return html`
<div class="${classMap({ "modal": true, "is-active": this.changePortModalVisible })}">
    <div class="modal-background"></div>
    <div class="modal-card">
        <header class="modal-card-head">
            <p class="modal-card-title">${msg('You are about to change boards')}</p>
            <button class="delete" aria-label="close" @click=${this.cancelPortChange}></button>
        </header>
        <section class="modal-card-body">
            ${msg('Connecting another board will close EchidnaBlocks and you will lose the program you currently have open. Save the project before continuing.')}
        </section>
        <footer class="modal-card-foot is-justify-content-flex-end">
            <button class="button is-danger" @click=${this.confirmPortChange}>
                ${msg('Go ahead, connect the board')}
            </button>
            <button class="button" @click=${this.cancelPortChange}>
                ${msg('cancel')}
            </button>
        </footer>
    </div>
</div>
        `
    }

    renderChangeLocaleModal() {
        return html`
<div class="${classMap({ "modal": true, "is-active": this.changeLocaleModalVisible })}">
    <div class="modal-background"></div>
    <div class="modal-card">
        <header class="modal-card-head">
            <p class="modal-card-title">${msg('You are about to change the language')}</p>
            <button class="delete" aria-label="close" @click=${this.cancelLocaleChange}></button>
        </header>
        <section class="modal-card-body">
            ${msg('Changing the language will close EchidnaBlocks and you will lose the program you currently have open. Save the project before continuing.')}
        </section>
        <footer class="modal-card-foot is-justify-content-flex-end">
            <button class="button is-danger" @click=${this.confirmLocaleChange}>
                ${msg('Go ahead, change the language')}
            </button>
            <button class="button" @click=${this.cancelLocaleChange}>
                ${msg('cancel')}
            </button>
        </footer>
    </div>
</div>
        `
    }

    renderPortSelector() {
        if (isWeb) {
            return html`<button class="button is-rounded" @click=${() => this.board.connect()}
                ?disabled=${!navigator.serial || this.board.connecting}>
                ${msg('Select a port')}
            </button>`;
        }
        return html`<button class=${classMap({ button: true, 'is-rounded': true, 'is-loading': this.board.connecting })}>
            ${this.board.activePort || msg('Select a port')}<ports-menu></ports-menu>
        </button>`;
    }

    homeTemplate() {
        return html`        
<div class="container is-fluid">
        <div class="box bg-color-gris">
            <div class="columns">
                <div class="column is-two-fifths">
                    <h1 class="title is-centered color-blanco">${msg("Welcome to EchidnaML")} (<span id="version">${this.version}</span>)</h1>
                    <h2 class="subtitle is-centered color-blanco">${msg("EchidnaBlocks and LearningML in your computer")}</h2>
                </div>

                <div class="column">
                    <div class="field is-grouped is-grouped-multiline is-justify-content-flex-end is-align-items-center">
                        <p class="control">
                            <echidnaml-status
                                echidnaStatus=${this.board.status}
                                echidnaBoardType=${this.board.boardType}>
                            </echidnaml-status>
                        </p>
                        ${this.board.status === 'no-firmata' && this.showButtonFirmata ? html`
                        <p class="control">
                            <button
                                class="${classMap({ "button": true, "is-warning": true, "is-rounded": true, "is-loading": this.board.uploadingFirmata })}"
                                @click=${this.uploadFirmata}
                                ?disabled=${this.board.uploadingFirmata}>
                                ${msg('Upload Firmata')}
                            </button>
                        </p>
                        ` : ''}
                        <p class="control">
                            ${this.renderPortSelector()}
                        </p>
                        <p class="control">
                            <echidnaml-buttons ?connectingEchidna="${this.board.notificationEchidnaConnectingVisible}"></echidnaml-buttons>
                        </p>
                    </div>
                </div>
            </div>

        </div>

        <div class="columns">
            <div class="column">
                <echidnaml-app-card
                    icon="./images/Icono_Echidna_sc.png"
                    screen="scratch"
                    summary=${msg("Code with EchidnaBlocks")}
                    description=${msg("Program an application with EchidnaBlocks. You can use all the programming blocks, as well as the special blocks to control the Echidna board and the LearningML blocks to use the Artificial Intelligence models built with the Machine Learning editor.")}
                    >
                </echidnaml-app-card>
            </div>
            <div class="column">
                <echidnaml-app-card                    
                    icon="./images/Icono_Echidna_ML.png"
                    screen="lml"
                    summary=${msg("Machine Learning Models")}
                    description=${msg("Build machine learning models capable of recognizing text, images, and assemblies Numerical. In addition, with EchidnaBlocks, you can program an application that uses the AI that you have built. You can even combine it to control the Echidna plaque.")}
                    >
                </echidnaml-app-card>
                
            </div>

        </div>
        <echidnaml-footer></echidnaml-footer>
    </div>

    ${this.renderChangePortModal()}
    ${this.renderChangeLocaleModal()}

    <echidnaml-modal-message
        name="echidnaNotFound"
        visible=${this.board.echidnaNotFoundVisible}
        summary="${msg('Board Not Found')}",
        description="${msg('No Echidna board detected on any USB port. Please connect an Echidna board and it will be detected automatically. You can continue using LearningML and EchidnaBlocks, but Echidna blocks will not work until a board is connected.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-message
        name="echidnaHasBeenDisconnected"
        visible=${this.board.echidnaHasBeenDisconnectedModalVisible}
        summary="${msg('Attention!')}",
        description="${msg('Attention! The board has been disconnected. You can continue to use LearningML and EchidnaBlocks, but Echidna blocks won\'t work. To use the board again you must reconnect it and choose it in the board selector.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-message
        name="firmataNotFound"
        visible=${this.board.firmataNotFoundVisible}
        summary="${msg('Firmata Not Installed')}",
        description="${msg('The connected board does not have Firmata firmware installed. Firmata is required for the board to communicate with EchidnaML. Please upload Firmata Arduino IDE.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-success
        name="boardConnectedSuccess"
        visible=${this.board.boardConnectedSuccessVisible}
        summary="${msg('Board Connected!')}"
        description="${msg('The Echidna board has been detected and connected successfully.')}"
        boardType="${this.board.boardType}"
        autoCloseTime="${this.successModalTime}"
        @modal-closed="${() => this.board.closeBoardConnectedSuccessModal()}"
    >
    </echidnaml-modal-success>
    `
    }

    appTemplate() {
        return html`
<div class="container is-fluid" style="height: 100vh; display: flex; flex-direction: column; padding-top: 0.5rem; padding-bottom: 0.5rem;">

    <div class="mb-2" style="flex-shrink: 0;">
        <div class="columns">
            <div class="column">
                <div class="field is-grouped is-align-items-center">
                    <p class="control">
                        <echidnaml-status
                            echidnaStatus=${this.board.status}
                            echidnaBoardType=${this.board.boardType}>
                        </echidnaml-status>
                    </p>
                    ${this.board.status === 'no-firmata' && this.showButtonFirmata ? html`
                    <p class="control">
                        <button
                            class="${classMap({ "button": true, "is-warning": true, "is-rounded": true, "is-loading": this.board.uploadingFirmata })}"
                            @click=${this.uploadFirmata}
                            ?disabled=${this.board.uploadingFirmata}>
                            ${msg('Upload Firmata')}
                        </button>
                    </p>
                    ` : ''}
                    <p class="control">
                        ${this.renderPortSelector()}
                    </p>
                    ${this.camera.shouldShowSelector ? html`
                    <p class="control">
                        <button class="button is-rounded">
                            ${this.camera.selectedLabel || msg('Select a camera')}<camera-menu></camera-menu>
                        </button>
                    </p>
                    ` : html`<camera-menu style="display: none;"></camera-menu>`}
                </div>
            </div>
            <div class="column">
                <echidnaml-buttons ?showLaunchButtons=${true} ?scratchVisible=${this.scratchVisible}></echidnaml-buttons>
            </div>
        </div>
    </div>

    <div id="blockApp" style="flex-grow: 1; min-height: 0; overflow: hidden;">
        ${!this.board.searching ?
                html`
            <iframe title="scratch" id="iEchidnaBlocks" allow="camera" src="${appUrl('scratch')}?locale=${this.locale}${isWeb ? '' : `&echidnaboardtype=${this.board.boardType}`}"
                style="width:100%; height:100%; border: none; float: left;"
                class="${classMap({ "hidden-iframe": !this.scratchVisible })}"
                @load=${this.handleIframeLoad}>
            </iframe>
            `
                :
                html`<echidnaml-loading-spinner></echidnaml-loading-spinner>`
            }
        
        <iframe title="lml" id="iEditor" allow="camera" src="${appUrl('editor')}?locale=${this.locale}"
            style="width:100%; height:100%; border: none; float: left;"
            class="${classMap({ "hidden-iframe": this.scratchVisible })}"
            @load=${this.handleIframeLoad}>
        </iframe>
    </div>

    ${this.renderChangePortModal()}
    ${this.renderChangeLocaleModal()}

    <echidnaml-modal-message
        name="echidnaNotFound"
        visible=${this.board.echidnaNotFoundVisible}
        summary="${msg('Board Not Found')}",
        description="${msg('No Echidna board detected on any USB port. Please connect an Echidna board and it will be detected automatically. You can continue using LearningML and EchidnaBlocks, but Echidna blocks will not work until a board is connected.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-message
        name="echidnaHasBeenDisconnected"
        visible=${this.board.echidnaHasBeenDisconnectedModalVisible}
        summary="${msg('Board Disconnected')}",
        description="${msg('The Echidna board has been disconnected. You can continue using LearningML and EchidnaBlocks, but Echidna blocks will not work. To use the board again, reconnect it to a USB port and it will be detected automatically.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-message
        name="firmataNotFound"
        visible=${this.board.firmataNotFoundVisible}
        summary="${msg('Firmata Not Installed')}",
        description="${msg('The connected board does not have Firmata firmware installed. Firmata is required for the board to communicate with EchidnaML. Please upload Firmata Arduino IDE.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-success
        name="boardConnectedSuccess"
        visible=${this.board.boardConnectedSuccessVisible}
        summary="${msg('Board Connected!')}"
        description="${msg('The Echidna board has been detected and connected successfully.')}"
        boardType="${this.board.boardType}"
        autoCloseTime="${this.successModalTime}"
        @modal-closed="${() => this.board.closeBoardConnectedSuccessModal()}"
    >
    </echidnaml-modal-success>

</div>
        `
    }

    updated(changedProperties) {
        if ((changedProperties.has('screen') && this.screen === 'app')) {
            this.camera.propagate();
        }
    }

    handleIframeLoad(event) {
        const iframeId = event?.target?.id;
        if (iframeId === 'iEchidnaBlocks') {
            this.scratchIframeReady = true;
            if (isWeb) this.board.attachScratch(event.target);
        } else if (iframeId === 'iEditor') {
            this.editorIframeReady = true;
        }

        // Reenvía la selección de cámara cuando el iframe termina de cargar.
        this.camera.propagate();
    }

    render() {
        if (this.screen == 'app') {
            return this.appTemplate();
        }

        if (this.screen == 'help') {
            return html`<echidnaml-help-screen></echidnaml-help-screen>`;
        }

        return this.homeTemplate();
    }

    createRenderRoot() {
        return this;
    }
}

window.customElements.define('echidnaml-gui', EchidnaMLGUI)
