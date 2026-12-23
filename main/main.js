'use strict';

/**
 * Módulo principal de Electron: gestiona ciclo de vida y orquesta los módulos.
 */

const {
  app,
  protocol,
  globalShortcut,
  dialog
} = require('electron');

const path = require('path');
const { state, constants } = require('./state');
const { closeCurrentBoard } = require('./BoardManager');
const { startWebServer } = require('./startWebServer');
const { ensureErrorWindow, createSplashWindow, createMainWindow } = require('./WindowManager');
const { wireIpcHandlers } = require('./IpcHandlers');
const { registerShortcuts } = require('./Shortcuts');

// Deshabilitar caché de GPU para evitar conflictos de WebGL entre iframes
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');

// En Linux, Electron requiere un chrome-sandbox con permisos root/setuid.
// Para desarrollo local con `yarn start`, evitamos ese requisito sin afectar builds empaquetadas.
if (process.platform === 'linux' && !app.isPackaged) {
  app.commandLine.appendSwitch('no-sandbox');
  app.commandLine.appendSwitch('disable-setuid-sandbox');
}

// Bloqueo de instancia única: si ya hay otra instancia corriendo, mostrar aviso y salir
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.whenReady().then(() => {
    dialog.showMessageBoxSync({
      type: 'info',
      title: 'EchidnaML',
      message: 'EchidnaML ya está en ejecución',
      detail: 'Ya hay una instancia de EchidnaML abierta. Cierra la instancia actual antes de abrir una nueva.',
      buttons: ['Cerrar'],
      defaultId: 0,
    });
    app.exit(0);
  });
  return;
}

// Si se intenta abrir una segunda instancia, enfocar la ventana existente
app.on('second-instance', () => {
  if (state.mainWindow) {
    if (state.mainWindow.isMinimized()) state.mainWindow.restore();
    state.mainWindow.focus();
  }
});

// Registrar esquemas privilegiados
protocol.registerSchemesAsPrivileged([
  { scheme: 'http', privileges: { standard: true, secure: true } }
]);

/**
 * Arranca el servidor web embebido y carga la interfaz de usuario.
 */
function bootWebServerAndLoadUI() {
  if (state.webServerRunning) return;

  startWebServer
    .startWebServer(constants.PORT)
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
    if (state.mainWindow === null || state.mainWindow.isDestroyed()) {
      // Resetear banderas
      state.splashMinTimeElapsed = false;
      state.mainWindowReady = false;
      state.mainWindowLoaded = false;

      state.splashWindow = createSplashWindow();
      state.mainWindow = createMainWindow();
      bootWebServerAndLoadUI();
    }
  });

  // Cierre de todas las ventanas: en tu código original siempre quit, lo mantengo
  app.on('window-all-closed', () => {
    console.log('window all closed');
    app.quit();
  });
});

// Limpieza en salida. La salida espera a que terminen las operaciones nativas del puerto serie:
// si una termina con Node ya apagándose, su callback lanza una excepción de C++ y la app aborta
// (macOS muestra «Electron se ha cerrado inesperadamente»).
// En will-quit, y no en before-quit, porque llega después de confirmar la salida: con Cmd+Q,
// before-quit llega antes del diálogo y cancelarlo dejaría la placa desconectada.
let cleanup = null;
let cleanedUp = false;
app.on('will-quit', (event) => {
  if (cleanedUp) return;
  event.preventDefault();
  // Otra petición de salida durante la limpieza no empieza otra: esa se resolvería al instante
  // y saldría con el cierre del puerto aún pendiente. Al terminar, la primera llama a app.quit().
  if (cleanup) return;
  // Cerrar el puerto emite board-closed: así no se trata como una desconexión que busca puertos.
  state.quitting = true;

  globalShortcut.unregisterAll();
  if (state.portScanInterval) {
    clearInterval(state.portScanInterval);
    state.portScanInterval = null;
  }

  // Un puerto bloqueado no debe impedir salir.
  const limit = new Promise(resolve => setTimeout(resolve, constants.QUIT_TIMEOUT_MS));
  cleanup = Promise.race([Promise.allSettled([state.portScan, closeCurrentBoard()]), limit]).finally(() => {
    cleanedUp = true;
    // Sin placa no hay nada que esperar y esto se ejecuta mientras Electron aún procesa el will-quit
    // cancelado: un app.quit() en ese momento se ignora y la app queda abierta sin ventanas.
    setImmediate(() => app.quit());
  });
});
