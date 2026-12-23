'use strict';

/**
 * Estado interno global compartido entre módulos del proceso principal.
 */
const state = {
  webServerRunning: false,
  activePort: '',
  echidnaLinkOnByPort: /** @type {Record<string, boolean>} */ ({}),
  board: /** @type {any|null} */ (null),
  changingPort: false,
  mainWindow: /** @type {import('electron').BrowserWindow|null} */ (null),
  splashWindow: /** @type {import('electron').BrowserWindow|null} */ (null),
  errorWindow: /** @type {import('electron').BrowserWindow|null} */ (null),
  helpWindow: /** @type {import('electron').BrowserWindow|null} */ (null),
  wsServer: /** @type {any|null} */ (null),
  portScanInterval: /** @type {NodeJS.Timeout|null} */ (null),
  portScan: /** @type {Promise<any>|null} */ (null),
  quitting: false,
  zoomFactor: 1.0,
  currentLocale: 'es',
  splashMinTimeElapsed: false,
  mainWindowReady: false,
  mainWindowLoaded: false,
  boardDetectionComplete: false,
};

/**
 * Constantes de configuración global.
 */
const constants = {
  PORT: 12653,
  OPEN_DEV_TOOLS: /^(1|true|yes)$/i.test(process.env.OPEN_DEV_TOOLS || ''),
  PORT_SCAN_MS: 3000,
  QUIT_TIMEOUT_MS: 2000,
  IS_MAC: process.platform === 'darwin',
  SPLASH_TIME: parseInt(process.env.SPLASH_TIME, 10) || 4000,
};

module.exports = {
  state,
  constants
};
