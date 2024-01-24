// Modules to control application life and create native browser window
const { app,
  BrowserWindow,
  protocol,
  systemPreferences,
  Menu,
  Tray,
  Notification,
  ipcMain } = require('electron');
const { echidnalink } = require('echidnalink-lib');
const nativeImage = require('electron').nativeImage;
const path = require('path');
const { startWebServer } = require('./startWebServer');


const PORT = 12653;
const OPEN_DEV_TOOLS = false;
let webServerRunning = false;
let scratchWindowOpen = false;
let lmlWindowOpen = false;
let echidnalinkOn = false;
let tray = null;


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

  let elink = echidnalink.startLink(tray);

  elink.board.on('fail', () => {
    echidnalinkOn = false;
    w.webContents.send('echidnalink-status', 0);
  });

  elink.board.on('ready', () => {
    echidnalinkOn = true;
    w.webContents.send('echidnalink-status', 1);
    tray.setToolTip('EchidnaLink activo');
    tray.setContextMenu(contextMenu);
  });

  console.log(`dos: ${echidnalinkOn}`);
}

const isMac = process.platform === 'darwin';

protocol.registerSchemesAsPrivileged([
  { scheme: 'http', privileges: { standard: true, secure: true } }
]);

function createChildWindow(hw, app, title) {
  const childWindow = new BrowserWindow({
    width: 1250,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    show: false,
    title: title,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js')
    }
  })

  if (!webServerRunning) {
    startWebServer.startWebServer(PORT)
      .on('error', err => {
        childWindow.loadFile("../renderer/error_init.html")
        setTimeout(() => { app.quit() }, 5000)
      })
      .on('listening', () => {
        // and load the index.html of the app.
        webServerRunning = true
      })
  }
  childWindow.loadURL(`http://localhost:${PORT}/${app}`,
    { name: title, extraHeaders: 'pragma: no-cache\n' })
  const [homeWindowX, homeWindowY] = hw.getPosition();
  let x = homeWindowX + 30;
  let y = homeWindowY + 30;
  // Para que se puedan cerrar la ventana con el aspa
  childWindow.webContents.on('will-prevent-unload', (e) => {
    e.preventDefault()
  })
  childWindow.on('close', () => {
    if (app == 'scratch') {
      scratchWindowOpen = false;
    } else if (app == 'editor') {
      lmlWindowOpen = false;
    }
  })
  childWindow.show();
  childWindow.setPosition(x, y);
  if (OPEN_DEV_TOOLS) childWindow.webContents.openDevTools();
  if (app == 'scratch') {
    scratchWindowOpen = true;
  } else if (app == 'editor') {
    lmlWindowOpen = true;
  }
}


function createWindow() {

  if (!webServerRunning) {
    startWebServer.startWebServer(PORT)
      .on('error', err => {
        childWindow.loadFile("../renderer/error_init.html")
        setTimeout(() => { app.quit() }, 5000)
      })
      .on('listening', () => {
        // and load the index.html of the app.
        webServerRunning = true
      })
  }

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

  //homeWindow.loadFile(path.join(__dirname, '../renderer/home.html'));
  homeWindow.loadFile(path.join(__dirname, '../renderer/scratch.html'));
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
  }, 0)

  ipcMain.on('open-scratch-window', () => {
    if (scratchWindowOpen) return;
    console.log("open-scratch-window");
    //homeWindow.loadURL(`http://localhost:${PORT}/scratch`,
    //  { name: 'LML Scratch', extraHeaders: 'pragma: no-cache\n' });
    homeWindow.loadFile(path.join(__dirname, '../renderer/scratch.html'));
  });

  ipcMain.on('open-lml-window', () => {
    if (lmlWindowOpen) return;
    console.log("open-lml-window");
    //homeWindow.loadURL(`http://localhost:${PORT}/editor`,
    //  { name: 'LML Scratch', extraHeaders: 'pragma: no-cache\n' });
    homeWindow.loadFile(path.join(__dirname, '../renderer/editor.html'))
  });

  ipcMain.on('connect-echidna', () => {
    console.log("event connect-echidna");
    startEchidnaLink(homeWindow);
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
