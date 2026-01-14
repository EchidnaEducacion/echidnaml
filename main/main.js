'use strict';

/**
 * Módulo principal de Electron: gestiona ciclo de vida, ventanas y la conexión Echidna.
 */

const {
  app,
  BrowserWindow,
  screen,
  protocol,
  systemPreferences,
  Notification,
  ipcMain,
  globalShortcut,
  dialog
} = require('electron');

const path = require('path');
const { echidnalink } = require('./EchidnaLink');
const { startWebServer } = require('./startWebServer');

/** =========================
 *  Constantes de configuración
 *  ========================= */
const PORT = 12653;
const OPEN_DEV_TOOLS = /^(1|true|yes)$/i.test(process.env.OPEN_DEV_TOOLS || '');
const PORT_SCAN_MS = 3000; // frecuencia de refresco de puertos
const IS_MAC = process.platform === 'darwin';

// Deshabilitar caché de GPU para evitar conflictos de WebGL entre iframes
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');

// Registrar esquemas privilegiados (mantengo tu configuración original)
protocol.registerSchemesAsPrivileged([
  { scheme: 'http', privileges: { standard: true, secure: true } }
]);

/** =========================
 *  Estado interno (encapsulado)
 *  ========================= */
const state = {
  webServerRunning: false,
  activePort: '',
  echidnaLinkOnByPort: /** @type {Record<string, boolean>} */ ({}),
  board: /** @type {any|null} */ (null),
  changingPort: false,
  mainWindow: /** @type {BrowserWindow|null} */ (null),
  splashWindow: /** @type {BrowserWindow|null} */ (null),
  errorWindow: /** @type {BrowserWindow|null} */ (null),
  helpWindow: /** @type {BrowserWindow|null} */ (null),
  wsServer: /** @type {any|null} */ (null),
  portScanInterval: /** @type {NodeJS.Timeout|null} */ (null),
  zoomFactor: 1.0,
  currentLocale: 'es',
  splashMinTimeElapsed: false,
  mainWindowReady: false,
  mainWindowLoaded: false,
};

/** =========================
 *  Utilidades
 *  ========================= */

/**
 * Envía a la ventana principal si existe.
 * @param {string} channel
 * @param {any} payload
 */
function sendToRenderer(channel, payload) {
  if (state.mainWindow && !state.mainWindow.isDestroyed()) {
    state.mainWindow.webContents.send(channel, payload);
  }
}

/**
 * Previene que el usuario recargue la ventana con F5, Ctrl+R o Cmd+R
 * @param {BrowserWindow} win
 */
function preventReload(win) {
  win.webContents.on('before-input-event', (event, input) => {
    // Prevenir F5
    if (input.key === 'F5') {
      event.preventDefault();
      return;
    }

    // Prevenir Ctrl+R (Windows/Linux) o Cmd+R (macOS)
    if ((input.control || input.meta) && input.key.toLowerCase() === 'r') {
      event.preventDefault();
      return;
    }
  });
}

async function confirmAndQuit(win) {
  const { response } = await dialog.showMessageBox(win, {
    type: 'question',
    buttons: ['Cancelar', 'Salir'],
    defaultId: 0,
    cancelId: 0,
    title: 'Salir de la aplicación',
    message: '¿Estás seguro de que quieres salir?',
    detail: 'Se cerrará la conexión con la placa Echidna y la aplicación se cerrará.'
  });

  if (response === 1) {
    win.removeAllListeners('close');
    app.quit();
  }
}

/**
 * Marca y gestiona la bandera de cambio de puerto con un pequeño debounce.
 * @param {boolean} value
 */
function setChangingPort(value) {
  state.changingPort = value;
  if (value) {
    // Vuelve a false en breve para no bloquear eventos prolongadamente
    setTimeout(() => { state.changingPort = false; }, 100);
  }
}

/** =========================
 *  Gestión de la placa Echidna
 *  ========================= */

/**
 * Cierra la placa actual si existe.
 */
function closeCurrentBoard() {
  if (state.board && typeof state.board.closeBoard === 'function') {
    try { state.board.closeBoard(); } catch (_) { /* no-op */ }
  }
}

/**
 * Cambia el puerto activo de la placa Echidna.
 * @param {string} portPath - Nuevo path del puerto serie.
 */
function changePort(portPath) {
  setChangingPort(true);
  console.log('closing board');
  closeCurrentBoard();

  if (state.activePort) state.echidnaLinkOnByPort[state.activePort] = false;

  console.log(`creating new board in port ${portPath} ('change-port' event)`);
  startEchidnaLink(portPath);
}

/**
 * Registra los manejadores de eventos del board una sola vez.
 * Coloca una marca `eventsRegistered = true` en la instancia.
 * @param {any} board
 */
function registerBoardEvents(board) {
  if (board.eventsRegistered) return;

  const w = state.mainWindow;

  board.eventEmitter.on('serialport-error', () => {
    console.log('Serialport error');
    sendToRenderer('board-not-found');
    new Notification({
      title: 'Attention',
      body:
        "Can't connect to the board. Possible causes:\n" +
        '- The board is not connected properly.\n' +
        '- Another application is using the serial port.\n' +
        '- The selected port is not correct.'
    }).show();
  });

  board.eventEmitter.on('board-closed', () => {
    console.log(`changingPort is ${state.changingPort}`);
    if (state.changingPort) {
      // Desconexión voluntaria por cambio de placa
      console.log('skip notify (intentional change)');
      return;
    }

    try {
      const portPath = board.board?.transport?.settings?.path;
      if (portPath) state.echidnaLinkOnByPort[portPath] = false;
    } catch (_) { /* no-op */ }

    console.log(state.echidnaLinkOnByPort);

    // Caso 3: Placa que estaba conectada se ha desconectado
    sendToRenderer('board-disconnected');

    new Notification({
      title: 'Board Disconnected',
      body: 'The Echidna board has been disconnected.'
    }).show();

    // Re-obtener puertos disponibles
    echidnalink.getPorts().then(ports => {
      sendToRenderer('echidnalink-ports', ports);
    }).catch(() => {/* no-op */ });
  });

  board.eventEmitter.on('board-ready', boardType => {
    const portPath = board.board?.transport?.settings?.path ?? '';
    state.echidnaLinkOnByPort[portPath] = true;
    state.activePort = portPath;

    console.log(
      `board-ready event received, echidnalinkOn: ${JSON.stringify(state.echidnaLinkOnByPort)}, activePort: ${state.activePort}`
    );

    sendToRenderer('echidna-board-type', boardType);
    sendToRenderer('echidnalink-active-port', portPath);
    sendToRenderer('board-connected');
  });

  board.eventEmitter.on('change-port', (portPath) => {
    console.log(`Board is not I2C and A5 level is low. Resetting port to ${portPath}`);
    changePort(portPath);
  });

  board.eventEmitter.on('firmata-not-detected', () => {
    console.log('Firmata not detected on connected board');

    // Guardar el puerto aunque Firmata no esté instalado
    // para poder usarlo en la función uploadFirmata
    const portPath = board.board?.transport?.settings?.path ?? board.portPath ?? '';
    if (portPath) {
      state.activePort = portPath;
      console.log(`Port saved for Firmata upload: ${portPath}`);
    }

    // Caso 2: Placa conectada pero sin Firmata instalado
    sendToRenderer('firmata-not-found');

    new Notification({
      title: 'Firmata Not Installed',
      body:
        'The connected board does not have Firmata firmware installed.\n' +
        'Firmata is required for the board to communicate with EchidnaML.\n' +
        'Please upload Firmata Arduino IDE.'
    }).show();
  });

  board.eventsRegistered = true;
}

/**
 * Inicia la conexión con la placa Echidna en el puerto especificado.
 * @param {string|null} portPath
 */
async function startEchidnaLink(portPath = null) {
  console.log(`startEchidnaLink called with port: ${portPath}`);

  // Enviar evento de búsqueda ANTES de iniciar el proceso
  sendToRenderer('board-searching');

  try {
    const result = await echidnalink.startBoard(portPath);

    // Caso 1: No se encontró ninguna placa conectada
    if (!result || !result.portPath) {
      console.log('No Echidna board found in any port');
      sendToRenderer('board-not-found');
      new Notification({
        title: 'Board Not Found',
        body:
          'No Echidna board detected.\n' +
          'Please connect an Echidna board to a USB port.'
      }).show();
      return;
    }

    // Caso 2: Se encontró puerto pero no se pudo crear la instancia de la placa
    if (!result.board) {
      console.log('Port found but board instance could not be created');
      sendToRenderer('board-not-found');
      return;
    }

    state.board = result.board;
    state.board.init(state.wsServer, result.portPath);
    registerBoardEvents(state.board);

  } catch (err) {
    console.error('startEchidnaLink error:', err);
    sendToRenderer('board-not-found');
  }
}

/**
 * Carga el firmware StandardFirmata en la placa Echidna usando arduino-cli
 */
async function uploadFirmata() {
  const { spawn } = require('child_process');
  const fs = require('fs');

  console.log('========== Starting Firmata upload ==========');

  // Verificar que existe el archivo .hex
  const hexPath = path.join(__dirname, '..', 'firmata', 'StandardFirmata.hex');
  console.log(`Hex file path: ${hexPath}`);

  if (!fs.existsSync(hexPath)) {
    console.error(`ERROR: Hex file not found at ${hexPath}`);
    sendToRenderer('firmata-upload-error', 'Hex file not found');
    return;
  }

  // Verificar que hay un puerto disponible
  // (cuando Firmata no está instalado, state.board existe pero no está conectado)
  if (!state.activePort) {
    console.error('ERROR: No port available for upload');
    console.error(`state.board: ${!!state.board}, state.activePort: ${state.activePort}`);
    sendToRenderer('firmata-upload-error', 'No port available');
    return;
  }

  const portPath = state.activePort;
  console.log(`Port to flash: ${portPath}`);

  // Detectar sistema operativo
  const platform = process.platform; // 'win32', 'darwin', 'linux'
  let platformDir;
  let avrdudeExe;

  if (platform === 'win32') {
    platformDir = 'windows';
    avrdudeExe = 'avrdude.exe';
  } else if (platform === 'linux') {
    platformDir = 'linux';
    avrdudeExe = 'avrdude';
  } else if (platform === 'darwin') {
    console.error('ERROR: macOS not yet supported for Firmata upload');
    sendToRenderer('firmata-upload-error', 'macOS not yet supported');
    return;
  } else {
    console.error(`ERROR: Unsupported platform: ${platform}`);
    sendToRenderer('firmata-upload-error', `Unsupported platform: ${platform}`);
    return;
  }

  // Rutas a avrdude y su configuración en tools/
  const avrdudePath = path.join(__dirname, '..', 'tools', platformDir, avrdudeExe);
  const avrdudeConf = path.join(__dirname, '..', 'tools', 'avrdude.conf');

  console.log(`Platform: ${platform} (${platformDir})`);
  console.log(`avrdude path: ${avrdudePath}`);
  console.log(`avrdude.conf path: ${avrdudeConf}`);

  if (!fs.existsSync(avrdudePath)) {
    console.error(`ERROR: avrdude not found at ${avrdudePath}`);
    sendToRenderer('firmata-upload-error', `avrdude not found for ${platform}`);
    return;
  }

  if (!fs.existsSync(avrdudeConf)) {
    console.error(`ERROR: avrdude.conf not found at ${avrdudeConf}`);
    sendToRenderer('firmata-upload-error', 'avrdude.conf not found');
    return;
  }

  try {
    // Cerrar la conexión actual con la placa
    console.log('Closing current board connection...');
    closeCurrentBoard();

    // Esperar un momento para que el puerto se libere completamente
    console.log('Waiting for port to be released...');
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Hacer un reset de la placa para activar el bootloader
    // En Arduino Nano, abrir el puerto a 1200 baud y cerrarlo activa el bootloader
    console.log('Resetting board to enter bootloader...');
    const { SerialPort } = require('serialport');

    let resetSuccess = false;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`Reset attempt ${attempt}/2...`);

        await new Promise((resolve, reject) => {
          const resetPort = new SerialPort({
            path: portPath,
            baudRate: 1200,
            autoOpen: false
          });

          const timeoutId = setTimeout(() => {
            try {
              resetPort.close();
            } catch(e) {}
            resolve();
          }, 3000);

          resetPort.open((err) => {
            if (err) {
              clearTimeout(timeoutId);
              console.log(`Reset port open error on attempt ${attempt}:`, err.message);
              resolve();
              return;
            }

            // Toggle DTR y RTS para forzar reset
            resetPort.set({ dtr: true, rts: true }, () => {
              setTimeout(() => {
                resetPort.set({ dtr: false, rts: false }, () => {
                  setTimeout(() => {
                    resetPort.close((closeErr) => {
                      clearTimeout(timeoutId);
                      if (!closeErr) {
                        console.log('Board reset completed successfully');
                        resetSuccess = true;
                      }
                      resolve();
                    });
                  }, 250);
                });
              }, 250);
            });
          });
        });

        if (resetSuccess) break;

        // Esperar entre intentos
        if (attempt < 2) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (resetErr) {
        console.log(`Reset attempt ${attempt} error:`, resetErr.message);
      }
    }

    // Esperar a que el bootloader esté listo (más tiempo si el reset fue exitoso)
    const bootloaderDelay = resetSuccess ? 1500 : 500;
    console.log(`Waiting ${bootloaderDelay}ms for bootloader to be ready...`);
    await new Promise(resolve => setTimeout(resolve, bootloaderDelay));

    // Intentar flashear con diferentes baudrates
    console.log('Starting flash process with avrdude...');

    // Intentar con diferentes baudrates (algunos clones usan 115200)
    const baudrates = [115200, 57600];
    let uploadSuccess = false;

    for (const baud of baudrates) {
      if (uploadSuccess) break;

      console.log(`Trying upload with baudrate: ${baud}...`);

      try {
        await new Promise((resolve, reject) => {
          const args = [
            `-C${avrdudeConf}`,
            '-v',
            '-patmega328p',
            '-carduino',
            `-P${portPath}`,
            `-b${baud}`,
            '-D',
            `-Uflash:w:${hexPath}:i`
          ];

          console.log(`Executing: ${avrdudePath} ${args.join(' ')}`);

          const avrdude = spawn(avrdudePath, args);
          let stdout = '';
          let stderr = '';

          avrdude.stdout.on('data', (data) => {
            const output = data.toString();
            stdout += output;
            console.log(`[avrdude] ${output.trim()}`);
          });

          avrdude.stderr.on('data', (data) => {
            const output = data.toString();
            stderr += output;
            console.log(`[avrdude] ${output.trim()}`);
          });

          avrdude.on('close', (code) => {
            if (code === 0) {
              console.log(`✓ Flash completed successfully with baudrate ${baud}`);
              uploadSuccess = true;
              resolve();
            } else {
              console.log(`Upload failed with baudrate ${baud}, trying next...`);
              reject(new Error(`Upload failed with exit code ${code}`));
            }
          });

          avrdude.on('error', (err) => {
            console.error('Failed to start avrdude:', err);
            reject(err);
          });
        });
      } catch (err) {
        console.log(`Baudrate ${baud} failed: ${err.message}`);
        if (baud === baudrates[baudrates.length - 1]) {
          throw new Error('All baudrate attempts failed');
        }
        // Esperar un poco antes de intentar con el siguiente baudrate
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    console.log('========== Firmata upload SUCCESS ==========');
    sendToRenderer('firmata-upload-success');

    // Esperar un momento y reconectar
    await new Promise(resolve => setTimeout(resolve, 2000));
    console.log('Reconnecting to board...');
    await startEchidnaLink(portPath);

  } catch (error) {
    console.error('========== Firmata upload FAILED ==========');
    console.error('Error:', error.message || error);
    sendToRenderer('firmata-upload-error', error.message || 'Upload failed');

    // Intentar reconectar de todos modos
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      await startEchidnaLink(portPath);
    } catch (reconnectError) {
      console.error('Reconnect error:', reconnectError);
    }
  }
}

/** =========================
 *  Ventanas
 *  ========================= */

/**
 * Intenta mostrar la ventana principal si se cumplen todas las condiciones.
 * Solo muestra la ventana si:
 * - Han pasado 5 segundos desde que se mostró la splash
 * - La ventana principal está lista (ready-to-show)
 */
function tryShowMainWindow() {
  if (state.splashMinTimeElapsed && state.mainWindowReady) {
    console.log('Both conditions met, closing splash and showing main window');

    // Cerrar splash screen
    if (state.splashWindow && !state.splashWindow.isDestroyed()) {
      state.splashWindow.close();
      state.splashWindow = null;
    }

    // Mostrar ventana principal
    if (state.mainWindow && !state.mainWindow.isDestroyed()) {
      state.mainWindow.show();
    }
  }
}

/**
 * Crea la ventana de splash screen.
 * @returns {BrowserWindow}
 */
function createSplashWindow() {
  const { width: scrW, height: scrH } = screen.getPrimaryDisplay().size;

  // Dimensiones exactas de la imagen splash
  const splashWidth = 500;
  const splashHeight = 650;

  // Calcular posición centrada
  const x = Math.floor((scrW - splashWidth) / 2);
  const y = Math.floor((scrH - splashHeight) / 2);

  const splash = new BrowserWindow({
    width: splashWidth,
    height: splashHeight,
    x: x,
    y: y,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    }
  });

  splash.loadFile(path.join(__dirname, 'splash.html'));

  splash.once('ready-to-show', () => {
    console.log('Splash ready-to-show, displaying for 5 seconds');
    splash.show();

    // Iniciar servicios ligeros durante la splash
    console.log('Starting lightweight services during splash screen...');

    // Refresco periódico de puertos
    if (!state.portScanInterval) {
      state.portScanInterval = setInterval(async () => {
        try {
          const ports = await echidnalink.getPorts();
          sendToRenderer('echidnalink-ports', ports);
        } catch (_) { /* no-op */ }
      }, PORT_SCAN_MS);
    }

    console.log('starting websocket');
    state.wsServer = echidnalink.startWebSocket();

    // Timer de 5 segundos para el tiempo mínimo de splash
    setTimeout(() => {
      console.log('Splash minimum time (5s) elapsed');
      state.splashMinTimeElapsed = true;
      tryShowMainWindow();
    }, 5000);
  });

  return splash;
}

/**
 * Crea la ventana principal.
 * @returns {BrowserWindow}
 */
function createMainWindow() {
  const { width: scrW, height: scrH } = screen.getPrimaryDisplay().size;

  if (IS_MAC) {
    // No bloquear: pedir permisos de cámara si aplica (no esperamos el resultado)
    systemPreferences.askForMediaAccess('camera')
      .then(() => console.log('OK camera'))
      .catch(() => {/* no-op */ });
  }

  const targetHeight = Math.floor(scrH * 0.9);
  const targetWidth = Math.floor(targetHeight * 1.78);

  console.log(`screen width: ${scrW}, height: ${scrH}`);
  console.log(`window width: ${targetWidth}, height: ${targetHeight}`);

  const win = new BrowserWindow({
    width: targetWidth,
    height: targetHeight,
    minWidth: 1068,
    minHeight: 600,
    show: false,    
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: true,
      webviewTag: false, 
      sandbox: true,
    }
  });

  win.setMenu(null);

  // Prevenir recarga con F5, Ctrl+R o Cmd+R
  preventReload(win);

  // Evita perder cambios al recargar (mantengo tu comportamiento)
  win.webContents.on('will-prevent-unload', (e) => {
    console.log(e);
    e.preventDefault();
  });

  // Notifica a renderer que ya puede medir el DOM (mitiga innerHeight=0)
  win.webContents.on('did-finish-load', () => {
    sendToRenderer('ready-to-measure', null);

    // GUI cargado: ahora es seguro iniciar búsqueda de placa
    if (!state.mainWindowLoaded) {
      state.mainWindowLoaded = true;
      console.log('Main window loaded, starting board search...');

      // Iniciar búsqueda de la placa después de que el GUI esté cargado
      startEchidnaLink(null).catch(err => {
        console.error('Error starting board:', err);
      });
    }
  });

  win.on('close', async (event) => {
    console.log('window close');
    event.preventDefault();
    await confirmAndQuit(win);
  });

  win.on('closed', () => {
    console.log('window closed');
    app.quit();
  });

  win.on('ready-to-show', async () => {
    console.log('Main window ready-to-show');

    // Marcar que la ventana principal está lista
    state.mainWindowReady = true;

    // Intentar mostrar la ventana principal (solo si han pasado 5s de splash)
    tryShowMainWindow();
  });

  if (OPEN_DEV_TOOLS) {
    win.webContents.openDevTools();
  }

  return win;
}

/**
 * Crea una ventana de error simple (perezosa).
 * @returns {BrowserWindow}
 */
function ensureErrorWindow() {
  if (state.errorWindow && !state.errorWindow.isDestroyed()) return state.errorWindow;

  state.errorWindow = new BrowserWindow({
    width: 1100,
    height: 200,
    show: false,
  });
  return state.errorWindow;
}

/**
 * Crea o muestra la ventana de ayuda.
 * @param {string} mode - 'help' para ayuda local o 'manual' para la URL del manual
 * @returns {BrowserWindow}
 */
function createHelpWindow(mode = 'help') {
  // Si ya existe y no está destruida, la enfocamos y actualizamos el contenido
  if (state.helpWindow && !state.helpWindow.isDestroyed()) {
    state.helpWindow.focus();
    if (mode === 'manual') {
      state.helpWindow.loadURL('https://rea.echidna.es/manual');
    } else {
      state.helpWindow.loadURL(`file://${__dirname}/../gui/dist/index.html?screen=help&locale=${state.currentLocale}`);
    }
    return state.helpWindow;
  }

  const { width: scrW, height: scrH } = screen.getPrimaryDisplay().size;
  const targetHeight = Math.floor(scrH * 0.8);
  const targetWidth = Math.floor(scrW * 0.7);

  state.helpWindow = new BrowserWindow({
    width: targetWidth,
    height: targetHeight,
    minWidth: 800,
    minHeight: 600,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: true,
      webviewTag: false,
      sandbox: true,
    }
  });

  state.helpWindow.setMenu(null);

  // Prevenir recarga con F5, Ctrl+R o Cmd+R
  preventReload(state.helpWindow);

  state.helpWindow.on('closed', () => {
    state.helpWindow = null;
  });

  // Cargar el contenido según el modo
  if (mode === 'manual') {
    state.helpWindow.loadURL('https://rea.echidna.es/manual');
  } else {
    state.helpWindow.loadURL(`file://${__dirname}/../gui/dist/index.html?screen=help&locale=${state.currentLocale}`);
  }

  state.helpWindow.once('ready-to-show', () => {
    state.helpWindow.show();
  });

  if (OPEN_DEV_TOOLS) {
    state.helpWindow.webContents.openDevTools();
  }

  return state.helpWindow;
}

/** =========================
 *  Web server embebido
 *  ========================= */

function bootWebServerAndLoadUI() {
  if (state.webServerRunning) return;

  startWebServer
    .startWebServer(PORT)
    .on('error', (err) => {
      console.error('Web server error:', err);
      const ew = ensureErrorWindow();
      ew.loadFile(path.join(__dirname, '../renderer/error_init.html'));
      ew.show();
      setTimeout(() => { app.quit(); }, 5000);
    })
    .on('listening', () => {
      state.webServerRunning = true;

      // Carga UI local (mantengo tu file:// hacia dist)
      if (state.mainWindow && !state.mainWindow.isDestroyed()) {
        state.mainWindow.loadURL(`file://${__dirname}/../gui/dist/index.html?screen=app&app=scratch`);
      }

      // IPC principal
      wireIpcHandlers();

      // Atajos de zoom
      registerShortcuts();
    });
}

/** =========================
 *  IPC y atajos
 *  ========================= */

function wireIpcHandlers() {
  // Evitar dobles registro si se re-creara la ventana (defensivo)
  ipcMain.removeAllListeners('exit');
  ipcMain.removeAllListeners('change-port');
  ipcMain.removeAllListeners('open-help');
  ipcMain.removeAllListeners('locale-changed');
  ipcMain.removeAllListeners('upload-firmata');

  ipcMain.on('exit', async (event, message) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) await confirmAndQuit(win);
  });

  ipcMain.on('change-port', (_event, portPath) => {
    console.log(`changing port to ${portPath}`);
    changePort(portPath);
  });

  ipcMain.on('open-help', (_event, mode = 'help') => {
    console.log(`opening help window in mode: ${mode}`);
    createHelpWindow(mode);
  });

  ipcMain.on('locale-changed', (_event, locale) => {
    console.log(`locale changed to ${locale}`);
    state.currentLocale = locale;
  });

  ipcMain.on('upload-firmata', async () => {
    console.log('IPC: upload-firmata received');
    await uploadFirmata();
  });
}

function registerShortcuts() {
  // Limpia antes por si re-entrara
  globalShortcut.unregisterAll();

  globalShortcut.register('CommandOrControl+Up', () => {
    state.zoomFactor = Math.min(5, state.zoomFactor + 0.1);
    if (state.mainWindow) state.mainWindow.webContents.setZoomFactor(state.zoomFactor);
  });

  globalShortcut.register('CommandOrControl+Down', () => {
    state.zoomFactor = Math.max(0.25, state.zoomFactor - 0.1);
    if (state.mainWindow) state.mainWindow.webContents.setZoomFactor(state.zoomFactor);
  });
}

/** =========================
 *  Ciclo de vida de la app
 *  ========================= */

// Datos de usuario por versión para evitar problemas de caché en nuevas actualizaciones
const version = app.getVersion();
app.setPath('userData', `${app.getPath('appData')}/${app.getName()}/${version}`);

app.whenReady().then(() => {
  // Resetear banderas de estado
  state.splashMinTimeElapsed = false;
  state.mainWindowReady = false;
  state.mainWindowLoaded = false;

  // Crear splash screen primero
  state.splashWindow = createSplashWindow();

  // Ventana principal (se muestra después via ready-to-show)
  state.mainWindow = createMainWindow();

  // Arranca servidor embebido y UI
  bootWebServerAndLoadUI();

  // Activación (macOS)
  app.on('activate', () => {
    console.log('activate');
    if (BrowserWindow.getAllWindows().length === 0) {
      // Resetear banderas
      state.splashMinTimeElapsed = false;
      state.mainWindowReady = false;
      state.mainWindowLoaded = false;

      state.splashWindow = createSplashWindow();
      state.mainWindow = createMainWindow();
      bootWebServerAndLoadUI();
    }
  });

  app.on('before-quit', () => {
    console.log('will quit');
  });

  // Cierre de todas las ventanas: en tu código original siempre quit, lo mantengo
  app.on('window-all-closed', () => {
    console.log('window all closed');
    app.quit();
  });
});

// Limpieza en salida
app.on('will-quit', () => {
  // Atajos
  globalShortcut.unregisterAll();

  // Intervalos
  if (state.portScanInterval) {
    clearInterval(state.portScanInterval);
    state.portScanInterval = null;
  }

  // Board
  closeCurrentBoard();
});
