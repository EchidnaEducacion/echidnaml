// Modules to control application life and create native browser window
const { app,
  BrowserWindow,
  protocol,
  systemPreferences,
  Menu,
  ipcMain } = require('electron');
const path = require('path');
const { startWebServer } = require('./startWebServer');


const PORT = 12653;
let webServerRunning = false;
let scratchWindowOpen = false;
let lmlWindowOpen = false;

const isMac = process.platform === 'darwin';

protocol.registerSchemesAsPrivileged([
  { scheme: 'http', privileges: { standard: true, secure: true } }
]);


function createWindow() {
  const { menu } = require('./menu.js')

  Menu.setApplicationMenu(Menu.buildFromTemplate(menu))


  if (isMac) {
    systemPreferences.askForMediaAccess('camera').then(() => { console.log("OK camera") });
  }

  const homeWindow = new BrowserWindow({
    width: 1250,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: false,
    }
  })

  const splash = new BrowserWindow({
    width: 600,
    height: 700,
    transparent: true,
    frame: false,
    alwaysOnTop: true
  });

  homeWindow.loadFile(path.join(__dirname, '../renderer/home.html'));
  splash.loadFile(path.join(__dirname, '../renderer/splash.html'));
  splash.center();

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
  })

  setTimeout(() => {
    splash.close()
    homeWindow.show()
  }, 0)

  ipcMain.on('open-scratch-window', () => {
    if (scratchWindowOpen) return;
    console.log("open-scratch-window");
    const scratchWindow = new BrowserWindow({
      width: 1250,
      height: 900,
      minWidth: 800,
      minHeight: 600,
      show: false,
      title: "LML Scratch",
      webPreferences: {
        preload: path.join(__dirname, 'preload.js')
      }
    })

    if (!webServerRunning) {
      startWebServer.startWebServer(PORT)
        .on('error', err => {
          scratchWindow.loadFile("../renderer/error_init.html")
          setTimeout(() => { app.quit() }, 5000)
        })
        .on('listening', () => {
          // and load the index.html of the app.
          webServerRunning = true
        })
    }
    scratchWindow.loadURL(`http://localhost:${PORT}/scratch`, { name: "LML Scratch", extraHeaders: 'pragma: no-cache\n' })
    const [homeWindowX, homeWindowY] = homeWindow.getPosition();
    let x = homeWindowX + 30;
    let y = homeWindowY + 30;
    // Para que se puedan cerrar la ventana con el aspa
    scratchWindow.webContents.on('will-prevent-unload', (e) => {
      e.preventDefault()
    })
    scratchWindow.on('close', () => { scratchWindowOpen = false; })
    scratchWindow.show();
    scratchWindow.setPosition(x, y);
    scratchWindowOpen = true;
    scratchWindow.webContents.openDevTools();

  });

  ipcMain.on('open-lml-window', () => {
    if (lmlWindowOpen) return;
    console.log("open-lml-window");
    const lmlWindow = new BrowserWindow({
      width: 1250,
      height: 900,
      minWidth: 800,
      minHeight: 600,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js')
      }
    })

    if (!webServerRunning) {
      startWebServer.startWebServer(PORT)
        .on('error', err => {
          lmlWindow.loadFile("../renderer/error_init.html")
          setTimeout(() => { app.quit() }, 5000)
        })
        .on('listening', () => {
          // and load the index.html of the app.
          webServerRunning = true
        })
    }
    lmlWindow.loadURL(`http://localhost:${PORT}/editor`, { extraHeaders: 'pragma: no-cache\n' })
    const [homeWindowX, homeWindowY] = homeWindow.getPosition();
    let x = homeWindowX + 30;
    let y = homeWindowY + 30;
    // Para que se puedan cerrar la ventana con el aspa
    lmlWindow.webContents.on('will-prevent-unload', (e) => {
      e.preventDefault()
    })
    lmlWindow.on('close', () => { lmlWindowOpen = false; });
    lmlWindow.show();
    lmlWindow.setPosition(x, y);
    lmlWindowOpen = true;
    lmlWindow.webContents.openDevTools();

  });

  // Open the DevTools.
  homeWindow.webContents.openDevTools();
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit()
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
