// Modules to control application life and create native browser window
const { app,
  BrowserWindow,
  screen,
  protocol,
  systemPreferences,
  Menu,
  Tray,
  Notification,
  ipcMain,
  globalShortcut
} = require('electron');
const { echidnalink } = require('echidnalink-lib');
const nativeImage = require('electron').nativeImage;
const path = require('path');
const { startWebServer } = require('./startWebServer');


const PORT = 12653;
const OPEN_DEV_TOOLS = false;
const splashTimeout = 0;
let webServerRunning = false;
let echidnalinkOn = false;
let echidnalinHaveBeenDisconnected = false;
let tray = null;
let elink = null;


function startEchidnaLink(w) {
  console.log(`uno: ${echidnalinkOn}`);
  if (echidnalinkOn) {
    let n = new Notification({
      title: "Atención",
      body: "La placa echidna ya está conectada"
    });
    n.show();
    return;
  }

  const iconPath = path.join(__dirname, '../images/echidna_40_24.png');
  const trayIcon = nativeImage.createFromPath(iconPath);

  tray = new Tray(trayIcon);

  const contextMenu = Menu.buildFromTemplate([
    { label: 'EchidnaLink v1.3.0' },
    { type: 'separator' },
    { label: 'Salir', click() { app.quit() } },
  ])

  echidnalink.startLink(tray).then(elink => {
    elink.board.on('fail', (e) => {
      console.log("Error al iniciar el link, posiblemente la placa no esté conectada: " + e.message);
    });

    tray.setToolTip('EchidnaLink activo');
    tray.setContextMenu(contextMenu);
    elink.board.on('fail', () => {
      showConnectionError();
    });

    elink.board.on('error', () => {
      showConnectionError();
    });

    elink.board.on('close', () => {
      console.log("echidnaml: Se ha perdido la conexión con la placa");
      echidnalinkOn = false;
      echidnalinHaveBeenDisconnected = true;
      w.webContents.send('echidnalink-status', -1);
      let n = new Notification({
        title: "Atención",
        body: "Se ha desconectado la placa. Debes cerrar la aplicación EchidnaML y volver a iniciarla para reconectarla"
      });
      n.show();

    });

    elink.board.on('ready', () => {
      echidnalinkOn = true;
      w.webContents.send('echidnalink-status', 1);
      tray.setToolTip('EchidnaLink activo');
      tray.setContextMenu(contextMenu);
    });
  });

  function showConnectionError() {
    echidnalinkOn = false;
    w.webContents.send('echidnalink-status', 0);
  }
}

const isMac = process.platform === 'darwin';

protocol.registerSchemesAsPrivileged([
  { scheme: 'http', privileges: { standard: true, secure: true } }
]);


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
        // and load the index.html of the app.
        webServerRunning = true
        homeWindow.loadURL(`file://${__dirname}/../gui/dist/index.html?screen=home`);
        //homeWindow.loadFile(path.join(__dirname, '../renderer/app.html'));

        homeWindow.webContents.on('will-prevent-unload', (e) => {
          console.log(e);
          e.preventDefault();
        })

        homeWindow.on('closed', function () {
          console.log("window closed");
          app.quit();
        })

        homeWindow.webContents.on('did-create-window', (childWindow) => {
          console.log("did create window");
          const [homeWindowX, homeWindowY] = homeWindow.getPosition();
          let x = homeWindowX + 10
          let y = homeWindowY + 10;
          childWindow.setPosition(x, y);
          // Para que se puedan cerrar las ventanas hijas con el aspa
          childWindow.webContents.on('will-prevent-unload', (e) => {
            e.preventDefault()
          })
        });

        const splash = new BrowserWindow({
          width: 600,
          height: 700,
          transparent: true,
          frame: false,
          alwaysOnTop: true
        });

        splash.loadFile(path.join(__dirname, '../renderer/splash.html'));
        splash.center();

        setTimeout(() => {
          splash.close()
          homeWindow.show()
          startEchidnaLink(homeWindow);
        }, splashTimeout)

        ipcMain.on('exit', () => {
          app.quit();
        });

        ipcMain.on('open-scratch-window', (e, value) => {
          console.log("open-scratch-window");
          homeWindow.loadURL(`file://${__dirname}/../gui/dist/index.html?screen=app`);
          // homeWindow.loadFile(path.join(__dirname, '../lit/dist/index.html?screen=app'))
          //   .then(() => {
          //     homeWindow.webContents.send('switch-app',
          //       {
          //         app: 'scratch',
          //         echidnalinkOn: value,
          //         echidnalinHaveBeenDisconnected: echidnalinHaveBeenDisconnected,
          //         size: homeWindow.getSize()
          //       });
          //   });
        });

        ipcMain.on('open-lml-window', (e, value) => {
          console.log("open-lml-window");
          homeWindow.loadURL(`file://${__dirname}/../gui/dist/index.html?screen=app`);
          // homeWindow.loadFile(path.join(__dirname, '../lit/dist/index.html?screen=app'))
          //   .then(() => {
          //     homeWindow.webContents.send('switch-app', {
          //       app: 'lml',
          //       echidnalinkOn: value,
          //       echidnalinHaveBeenDisconnected: echidnalinHaveBeenDisconnected,
          //       size: homeWindow.getSize()
          //     });
          //   })
        });

        ipcMain.on('connect-echidna', () => {
          console.log("event connect-echidna");
          startEchidnaLink(homeWindow);
        });

        ipcMain.on('ask-echidnalink-status', () => {
          homeWindow.webContents.send('echidnalink-status', echidnalinkOn ? 1 : 0);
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
  app.on('window-all-closed', function () {
    console.log("window all closed");
    app.quit();
  })
})


// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
