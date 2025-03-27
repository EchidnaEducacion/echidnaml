/**
 * Módulos para controlar el ciclo de vida de la aplicación y crear ventanas nativas del navegador.
 */
const { app,
  BrowserWindow,
  screen,
  protocol,
  systemPreferences,
  Notification,
  ipcMain,
  globalShortcut
} = require('electron');
const { echidnalink } = require('./EchidnaLink');
const path = require('path');
const { startWebServer } = require('./startWebServer');

const PORT = 12653;
const OPEN_DEV_TOOLS = false;
let webServerRunning = false;
let echidnalinkOn = {};
let activePort = '';
let _board_;
let changingPort = false;

const isMac = process.platform === 'darwin';

protocol.registerSchemesAsPrivileged([
  { scheme: 'http', privileges: { standard: true, secure: true } }
]);

/**
 * Cambia el puerto activo de la placa Echidna.
 * @param {BrowserWindow} homeWindow - La ventana principal de la aplicación.
 * @param {Server} io - La instancia del servidor WebSocket.
 * @param {string} portPath - El nuevo path del puerto serie.
 */
function changePort(homeWindow, io, portPath) {
  changingPort = true;
  // si no había ningún puerto abierto no lo cierres
  console.log(`closing board`);
  if (activePort != '') _board_.closeBoard();
  setTimeout(() => { changingPort = false; }, 100);
  echidnalinkOn[activePort] = false;
  console.log(`creating new board in port ${portPath} ('change-port' event)`);
  startEchidnaLink(homeWindow, io, portPath);
}

/**
 * Inicia la conexión con la placa Echidna en el puerto especificado.
 * @param {BrowserWindow} w - La ventana principal de la aplicación.
 * @param {Server} io - La instancia del servidor WebSocket.
 * @param {string|null} portPath - El path del puerto serie o null para selección automática.
 */
function startEchidnaLink(w, io, portPath = null) {

  console.log(`startEchidnaLink function called with port: ${portPath}`);

  let homeWindow = w;

  echidnalink.startBoard(portPath).then(b => {
    if (b.board == null) {
      console.log("Connection error");
      w.webContents.send('echidnalink-status', 0);
    } else {
      _board_ = b.board;
      _board_.init(io, b.portPath);

      // `_board_ es un singleton, y solo necesitamos registrar los manejadores de
      // eventos una sola vez. Pero `startEchidnaLink()` se llama cada vez que cambiamos
      // de puerto. Por ello debemos asegurarnos de que el registro de los manejadores de 
      // eventos se realice una sola vez para evitar que se ejecute el código de los 
      // manejadores varias veces. Esta es la función del atributo `eventsRegistered`, 
      // el cual se pone a `true` la primera vez que se registran los manejadores.
      if (!_board_.eventsRegistered) {

        _board_.eventEmitter.on('serialport-error', () => {
          console.log("Serialport error");
          w.webContents.send('echidnalink-status', -1);
          let n = new Notification({
            title: "Atención",
            body: "No he podido conectar con la placa.¿La has desconectado mi amor?"
          });
          n.show();
        })


        _board_.eventEmitter.on('board-closed', () => {
          console.log(`changingPort is ${changingPort}`)
          if (changingPort) { // la desconexión se ha producido voluntariamente por un cambio de placa
            console.log("paso de avisar");
            return;
          }
          echidnalinkOn[_board_.board.transport.settings.path] = false;
          console.log(echidnalinkOn);
          echidnalinHaveBeenDisconnected = true;
          w.webContents.send('echidnalink-status', -1);
          let n = new Notification({
            title: "Atención",
            body: "Se ha desconectado la placa. Debes cerrar la aplicación EchidnaML y volver a iniciarla para reconectarla"
          });
          n.show();

          // volvemos a obtener los puertos con placas
          echidnalink.getPorts().then(ports => {
            w.webContents.send('echidnalink-ports', ports);
          })

        });

        _board_.eventEmitter.on('echidnalink-status', value => {
          w.webContents.send('echidnalink-status', value);
        });

        _board_.eventEmitter.on('board-ready', boardType => {
          let portPath = _board_.board.transport.settings.path;
          echidnalinkOn[portPath] = true;
          activePort = portPath;
          console.log(`board-ready even received, echidnalinkOn: ${JSON.stringify(echidnalinkOn)}, activePort: ${activePort}`);
          w.webContents.send('echidna-board-type', boardType);
          w.webContents.send('echidnalink-active-port', portPath)
          w.webContents.send('echidnalink-status', 1);
        });

        _board_.eventEmitter.on('change-port', portPath => {
          console.log(`Board is not I2C and A5 level is low. Reseting port to ${portPath}`);
          changePort(homeWindow, io, portPath);
        })

        _board_.eventsRegistered = true;
      }

    }

  });

}

/**
 * Crea la ventana principal de la aplicación y configura el servidor web.
 */
function createWindow() {

  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.size;

  if (isMac) {
    systemPreferences.askForMediaAccess('camera').then(() => { console.log("OK camera") });
  }

  let _height = 0.9 * height;
  let _width = 1.78 * _height;
  console.log(`width: ${width}, height: ${height}`);
  console.log(`_width: ${_width}, _height: ${_height}`);
  const homeWindow = new BrowserWindow({
    width: parseInt(_width),
    height: parseInt(_height),
    minWidth: 1068,
    minHeight: 600,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: true,
    }
  })

  homeWindow.setMenu(null);

  const errorWindow = new BrowserWindow({
    width: 1100,
    height: 200,
    show: false,
  })

  if (!webServerRunning) {
    startWebServer.startWebServer(PORT)
      .on('error', err => {
        errorWindow.loadFile(path.join(__dirname, '../renderer/error_init.html'));
        errorWindow.show();
        setTimeout(() => { app.quit() }, 5000)
      })
      .on('listening', () => {
        let io;
        // and load the index.html of the app.
        webServerRunning = true
        homeWindow.loadURL(`file://${__dirname}/../gui/dist/index.html?screen=home`);
        homeWindow.webContents.on('will-prevent-unload', (e) => {
          console.log(e);
          e.preventDefault();
        })

        // Este evento garantiza que el DOM ha sido cargado completamente, 
        // entonces se notifica al proceso renderer (lit) para que pueda tomar
        // con seguridad la medida de la pantalla. Si no se hace esto, en muchas ocasiones,
        // de manera aleatoria, `window.innerHeight` es 0px y los iframes de Scratch y LearningML
        // no se pintan.
        homeWindow.webContents.on('did-finish-load', () => {
          homeWindow.webContents.send('ready-to-measure');
        });

        homeWindow.on('closed', function () {
          console.log("window closed");
          app.quit();
        })

        homeWindow.on('ready-to-show', () => {
          homeWindow.show();
          // Comprobamos cada 3 segundos si hay alguna placa nueva conectada
          setInterval(() => {
            echidnalink.getPorts().then(ports => {
              homeWindow.webContents.send('echidnalink-ports', ports);
            })
          }, 3000)
          console.log(`starting websocket`);
          io = echidnalink.startWebSocket();
          console.log(`creating new board in a port found automatically ('ready-to-show' event)`);
          startEchidnaLink(homeWindow, io);
        })


        ipcMain.on('exit', () => {
          app.quit();
        });

        ipcMain.on('change-port', (event, portPath) => {
          console.log(`changing port to ${portPath}`);
          changePort(homeWindow, io, portPath);
        });
      });
  }

  let zoomFactor = 1.0;
  globalShortcut.register('CommandOrControl+Up', () => {
    zoomFactor += 0.1;
    homeWindow.webContents.setZoomFactor(zoomFactor);
  });

  globalShortcut.register('CommandOrControl+Down', () => {
    zoomFactor -= 0.1;
    homeWindow.webContents.setZoomFactor(zoomFactor);
  });

  // Open the DevTools.
  if (OPEN_DEV_TOOLS) homeWindow.webContents.openDevTools();
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  createWindow();

  /**
   * Evento que se dispara cuando la aplicación es activada.
   * En macOS es común recrear una ventana cuando el icono del dock es clicado
   * y no hay otras ventanas abiertas.
   */
  app.on('activate', function () {
    console.log("activate");
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })

  app.on('before-quit', function () {
    console.log("will quit");
  })

  // Quit when all windows are closed, except on macOS. There, it's common
  // for applications and their menu bar to stay active until the user quits
  // explicitly with Cmd + Q.
  /**
   * Evento que se dispara cuando todas las ventanas están cerradas.
   * En macOS, es común que las aplicaciones y su barra de menú permanezcan activas
   * hasta que el usuario salga explícitamente con Cmd + Q.
   */
  app.on('window-all-closed', function () {
    console.log("window all closed");
    app.quit();
  })
})


// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
