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
import "./loading-spinner";
import { classMap } from 'lit/directives/class-map.js';
import "./camera-menu";
import "./help-screen";

export class EchidnaMLGUI extends LitElement {

    static properties = {
        screen: { type: String },
        echidnaStatus: { type: Number },
        echidnaHasBeenDisconnectedModalVisible: { type: Number },
        echidnaNotFoundVisible: { type: Number },
        notificationEchidnaConnectingVisible: { type: Number },
        scratchVisible: { type: Boolean },
        searchingBoard: { type: Boolean },
        locale: { type: String },
        activePort: { type: String },
        connectingEchidna: { type: Boolean },
        changePortModalVisible: { type: Boolean },
        pendingPort: { type: String },
        changeLocaleModalVisible: { type: Boolean },
        pendingLocale: { type: String },
        selectedCameraId: { type: String },
        selectedCameraLabel: { type: String },
        shouldShowCameraSelector: { type: Boolean },
        firmataNotFoundVisible: { type: Number },
        uploadingFirmata: { type: Boolean },
        showButtonFirmata: { type: Boolean }
    }

    constructor() {
        super();
        this.screen = 'home';
        this.version = pjson.version;
        this.echidnaStatus = 'not-found';
        this.echidnaHasBeenDisconnectedModalVisible = 0;
        this.echidnaNotFoundVisible = 0;
        this.firmataNotFoundVisible = 0;
        this.notificationEchidnaConnectingVisible = 1;
        this.scratchVisible = true;
        this.echidnaBoardType = 'black-i2c';
        this.searchingBoard = true;
        this.locale = 'es';
        this.activePort = (typeof window !== 'undefined' && window.localStorage)
            ? window.localStorage.getItem('activePort') || ''
            : '';
        this.connectingEchidna = false;
        this.changePortModalVisible = false;
        this.pendingPort = '';
        this.changeLocaleModalVisible = false;
        this.pendingLocale = '';
        this.selectedCameraId = (typeof window !== 'undefined' && window.localStorage)
            ? window.localStorage.getItem('selectedCameraId') || ''
            : '';
        this.selectedCameraLabel = (typeof window !== 'undefined' && window.localStorage)
            ? window.localStorage.getItem('selectedCameraLabel') || ''
            : '';
        this.shouldShowCameraSelector = false;
        this.uploadingFirmata = false;
        this.showButtonFirmata = (typeof window !== 'undefined' && window.electron && window.electron.env)
            ? window.electron.env.SHOW_BUTTON_FIRMATA
            : false;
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
        window.electron.receive('ready-to-measure', () => {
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
            this.applyCameraSelection(event.detail);
        });

        this.addEventListener('camera-selector-visibility-changed', event => {
            if (event.detail && event.detail.shouldShow !== undefined) {
                this.shouldShowCameraSelector = event.detail.shouldShow;
            }
        });

        this.addEventListener('locale-change-requested', event => {
            if (!event.detail) {
                return;
            }
            this.pendingLocale = event.detail;
            this.changeLocaleModalVisible = true;
        });

        this.addEventListener('connectingEchidna', () => {
            this.connectingEchidna = true;
        });

        // Evento semántico: buscando placa
        window.electron.receive('board-searching', () => {
            console.log('Board searching');
            this.echidnaStatus = 'searching';
            this.searchingBoard = true;
            this.notificationEchidnaConnectingVisible = 0;
        });

        // Evento semántico: placa conectada exitosamente
        window.electron.receive('board-connected', () => {
            console.log('Board connected successfully');
            this.echidnaStatus = 'connected';
            this.searchingBoard = false;
            this.connectingEchidna = false;
            this.notificationEchidnaConnectingVisible = 0;
        });

        window.electron.receive('echidnalink-active-port', (port) => {
            console.log("active port received");
            const normalizedPort = port || '';
            this.activePort = normalizedPort;
            window.localStorage.setItem('activePort', normalizedPort);
        });

        window.electron.receive('echidna-board-type', (value) => {
            console.log(`Echidna board type ${value}`)
            this.echidnaBoardType = value;
            this.requestUpdate();
        });

        // Caso 1: No se encuentra ninguna placa conectada
        window.electron.receive('board-not-found', () => {
            console.log('No board found in any port');
            this.echidnaStatus = 'not-found';
            this.echidnaNotFoundVisible = 1;
            this.searchingBoard = false;
            this.activePort = '';
            this.connectingEchidna = false;
            window.localStorage.setItem('activePort', '');
        });

        // Caso 2: Placa encontrada pero sin Firmata instalado
        window.electron.receive('firmata-not-found', () => {
            console.log('Firmata not found on board');
            this.echidnaStatus = 'no-firmata';
            this.firmataNotFoundVisible = 1;
            this.searchingBoard = false;
            this.activePort = '';
            this.connectingEchidna = false;
            window.localStorage.setItem('activePort', '');
        });

        // Caso 3: Placa desconectada (estaba funcionando y se desconectó)
        window.electron.receive('board-disconnected', () => {
            console.log('Board has been disconnected');
            this.echidnaStatus = 'disconnected';
            this.echidnaHasBeenDisconnectedModalVisible = 1;
            this.activePort = '';
            this.searchingBoard = false;
            window.localStorage.setItem('activePort', '');
        });

        // Eventos de carga de Firmata
        window.electron.receive('firmata-upload-success', () => {
            console.log('Firmata uploaded successfully');
            this.uploadingFirmata = false;
            this.firmataNotFoundVisible = 0;
        });

        window.electron.receive('firmata-upload-error', (error) => {
            console.error('Firmata upload error:', error);
            this.uploadingFirmata = false;
            alert(`Error uploading Firmata: ${error}`);
        });

    }

    uploadFirmata() {
        console.log('Uploading Firmata...');
        this.uploadingFirmata = true;
        window.electron.send('upload-firmata');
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
        this.connectingEchidna = true;
        this.notificationEchidnaConnectingVisible = 1;
        window.electron.send('change-port', this.pendingPort);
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

    applyCameraSelection(camera) {
        const deviceId = camera?.deviceId || '';
        const label = camera?.label || '';
        this.selectedCameraId = deviceId;
        this.selectedCameraLabel = label;

        if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('selectedCameraId', deviceId);
            window.localStorage.setItem('selectedCameraLabel', label);
        }

        if (window.electron?.send) {
            window.electron.send('camera-selected', { deviceId, label });
        }

        this.propagateCameraSelection();
    }

    propagateCameraSelection() {
        // Notifica a las apps embebidas para que usen la cámara seleccionada.
        const message = {
            type: 'echidna-camera-selected',
            deviceId: this.selectedCameraId,
            label: this.selectedCameraLabel
        };

        ['iEchidnaBlocks', 'iEditor'].forEach(id => {
            console.log("antes de is ready");
            const frame = this.querySelector(`#${id}`);
            const isReady = id === 'iEchidnaBlocks' ? this.scratchIframeReady : this.editorIframeReady;
            if (isReady && frame?.contentWindow) {
                console.log("is ready");
                frame.contentWindow.postMessage(message, '*');
            }
        });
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
                                echidnaStatus=${this.echidnaStatus}
                                echidnaBoardType=${this.echidnaBoardType}>
                            </echidnaml-status>
                        </p>
                        ${this.echidnaStatus === 'no-firmata' && this.showButtonFirmata ? html`
                        <p class="control">
                            <button
                                class="${classMap({ "button": true, "is-warning": true, "is-rounded": true, "is-loading": this.uploadingFirmata })}"
                                @click=${this.uploadFirmata}
                                ?disabled=${this.uploadingFirmata}>
                                ${msg('Upload Firmata')}
                            </button>
                        </p>
                        ` : ''}
                        <p class="control">
                            <button class="${classMap({ "button": true, "is-rounded": true, "is-loading": this.connectingEchidna })}">
                                ${this.activePort || msg('Select a port')}<ports-menu></ports-menu>
                            </button>
                        </p>
                        <p class="control">
                            <echidnaml-buttons ?connectingEchidna="${this.notificationEchidnaConnectingVisible}"></echidnaml-buttons>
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
        visible=${this.echidnaNotFoundVisible}
        summary="${msg('Board Not Found')}",
        description="${msg('No Echidna board detected on any USB port. Please connect an Echidna board and it will be detected automatically. You can continue using LearningML and EchidnaBlocks, but Echidna blocks will not work until a board is connected.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-message
        name="echidnaHasBeenDisconnected"
        visible=${this.echidnaHasBeenDisconnectedModalVisible}
        summary="${msg('Attention!')}",
        description="${msg('Attention! The board has been disconnected. You can continue to use LearningML and EchidnaBlocks, but Echidna blocks won\'t work. To use the board again you must reconnect it and choose it in the board selector.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-message
        name="firmataNotFound"
        visible=${this.firmataNotFoundVisible}
        summary="${msg('Firmata Not Installed')}",
        description="${msg('The connected board does not have Firmata firmware installed. Firmata is required for the board to communicate with EchidnaML. Please upload Firmata using the Upload Firmata button or Arduino IDE.')}"
    >
    </echidnaml-modal-message>
    `
    }

    appTemplate() {
        return html`
<div class="container is-fluid">

    <div class="block mt-2 is-flex-direction-column is-justify-content-center">   
        <div class="columns">
            <div class="column">
                <div class="field is-grouped is-align-items-center">
                    <p class="control">
                        <echidnaml-status 
                            echidnaStatus=${this.echidnaStatus}
                            echidnaBoardType=${this.echidnaBoardType}>
                        </echidnaml-status>
                    </p>
                    ${this.echidnaStatus === 'no-firmata' && this.showButtonFirmata ? html`
                    <p class="control">
                        <button
                            class="${classMap({ "button": true, "is-warning": true, "is-rounded": true, "is-loading": this.uploadingFirmata })}"
                            @click=${this.uploadFirmata}
                            ?disabled=${this.uploadingFirmata}>
                            ${msg('Upload Firmata')}
                        </button>
                    </p>
                    ` : ''}
                    <p class="control">
                        <button class="${classMap({ "button": true, "is-rounded": true, "is-loading": this.connectingEchidna })}">
                            ${this.activePort || msg('Select a port')}<ports-menu></ports-menu>
                        </button>
                    </p>
                    ${this.shouldShowCameraSelector ? html`
                    <p class="control">
                        <button class="button is-rounded">
                            ${this.selectedCameraLabel || msg('Select a camera')}<camera-menu></camera-menu>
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
    
    <div id="blockApp" style="height: ${this.windowHeight};" class="block">
        ${!this.searchingBoard ?
                html`
            <iframe title="scratch" id="iEchidnaBlocks" allow="camera" src="http://localhost:12653/scratch/?locale=${this.locale}&echidnaboardtype=${this.echidnaBoardType}"
                style="width:100%; height:100%; border: none; float: left;"
                class="${classMap({ "hidden-iframe": !this.scratchVisible })}"
                @load=${this.handleIframeLoad}>
            </iframe>
            `
                :
                html`<echidnaml-loading-spinner></echidnaml-loading-spinner>`
            }
        
        <iframe title="lml" id="iEditor" allow="camera" src="http://localhost:12653/editor/?locale=${this.locale}"
            style="width:100%; height:100%; border: none; float: left;"
            class="${classMap({ "hidden-iframe": this.scratchVisible })}"
            @load=${this.handleIframeLoad}>
        </iframe>
    </div>

    ${this.renderChangePortModal()}
    ${this.renderChangeLocaleModal()}

    <echidnaml-modal-message
        name="echidnaNotFound"
        visible=${this.echidnaNotFoundVisible}
        summary="${msg('Board Not Found')}",
        description="${msg('No Echidna board detected on any USB port. Please connect an Echidna board and it will be detected automatically. You can continue using LearningML and EchidnaBlocks, but Echidna blocks will not work until a board is connected.')}"
    >
    </echidnaml-modal-message>

    <echidnaml-modal-message
        name="echidnaHasBeenDisconnected"
        visible=${this.echidnaHasBeenDisconnectedModalVisible}
        summary="${msg('Board Disconnected')}",
        description="${msg('The Echidna board has been disconnected. You can continue using LearningML and EchidnaBlocks, but Echidna blocks will not work. To use the board again, reconnect it to a USB port and it will be detected automatically.')}"
    >
    >
    </echidnaml-modal-message>

    <echidnaml-modal-message
        name="firmataNotFound"
        visible=${this.firmataNotFoundVisible}
        summary="${msg('Firmata Not Installed')}",
        description="${msg('The connected board does not have Firmata firmware installed. Firmata is required for the board to communicate with EchidnaML. Please upload Firmata using the Upload Firmata button or Arduino IDE.')}"
    >
    </echidnaml-modal-message>

</div>        
        `
    }

    updated(changedProperties) {
        if ((changedProperties.has('screen') && this.screen === 'app') ||
            changedProperties.has('selectedCameraId') ||
            changedProperties.has('selectedCameraLabel')) {
            this.propagateCameraSelection();
        }
    }

    handleIframeLoad(event) {
        const iframeId = event?.target?.id;
        if (iframeId === 'iEchidnaBlocks') {
            this.scratchIframeReady = true;
        } else if (iframeId === 'iEditor') {
            this.editorIframeReady = true;
        }

        // Reenvía la selección de cámara cuando el iframe termina de cargar.
        this.propagateCameraSelection();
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
