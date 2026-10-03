/**
 * Global setup for Playwright E2E tests
 * This runs once before all tests to ensure a clean and consistent state
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { echidnalink } = require('../../main/EchidnaLink');

/**
 * Get the Electron user data directory based on the platform
 */
function getElectronUserDataPath() {
    const appName = 'echidnaml';
    switch (process.platform) {
        case 'win32':
            return path.join(process.env.APPDATA || '', appName);
        case 'darwin':
            return path.join(os.homedir(), 'Library', 'Application Support', appName);
        default: // linux and others
            return path.join(os.homedir(), '.config', appName);
    }
}

/**
 * Clean localStorage by modifying the Preferences file to set Spanish locale
 */
function ensureSpanishLocale() {
    const userDataPath = getElectronUserDataPath();
    const localStoragePath = path.join(userDataPath, 'Local Storage', 'leveldb');

    console.log('[Global Setup] Electron user data path:', userDataPath);

    // Try to find and modify localStorage if it exists
    // The locale is stored in localStorage as 'selectedLocale'
    // Since we can't easily modify leveldb, we'll set an environment variable
    // that tests can use to force the locale

    // Set environment variable for tests to use
    process.env.E2E_FORCE_LOCALE = 'es';

    console.log('[Global Setup] Set E2E_FORCE_LOCALE=es for tests');
}

/**
 * Detect a connected Echidna board (same USB ids as the app, see main/EchidnaLink.js)
 * and expose the result to the tests through E2E_BOARD_CONNECTED.
 * Tests that need the board call requireBoard() and are skipped when it is missing.
 */
async function detectBoard() {
    let ports = [];
    try {
        ports = await echidnalink.getPorts();
    } catch (e) {
        console.warn('[Global Setup] Could not list serial ports:', e.message);
    }

    process.env.E2E_BOARD_CONNECTED = ports.length > 0 ? '1' : '0';

    if (ports.length > 0) {
        console.log(`[Global Setup] Echidna board detected on ${ports[0].path}`);
    } else {
        console.warn([
            '',
            '============================================================',
            ' ⚠  No se ha detectado ninguna placa Echidna conectada por USB.',
            '    Los tests que requieren placa (basic-flow) se omitirán.',
            '    Conecta la placa y vuelve a lanzar los tests para ejecutarlos.',
            '============================================================',
            ''
        ].join('\n'));
    }
}

/**
 * Main setup function
 */
async function globalSetup() {
    console.log('[Global Setup] Starting global setup for E2E tests...');

    ensureSpanishLocale();
    await detectBoard();

    console.log('[Global Setup] Global setup completed.');
}

module.exports = globalSetup;
