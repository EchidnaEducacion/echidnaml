/**
 * Global setup for Playwright E2E tests
 * This runs once before all tests to ensure a clean and consistent state
 */
const fs = require('fs');
const path = require('path');
const os = require('os');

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
 * Main setup function
 */
async function globalSetup() {
    console.log('[Global Setup] Starting global setup for E2E tests...');

    ensureSpanishLocale();

    console.log('[Global Setup] Global setup completed.');
}

module.exports = globalSetup;
