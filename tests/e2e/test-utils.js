/**
 * Utility functions for E2E tests
 */

/**
 * Wait for the main window to be ready and set Spanish locale
 * @param {import('@playwright/test').ElectronApplication} electronApp
 * @returns {Promise<import('@playwright/test').Page>}
 */
async function getMainWindowWithSpanishLocale(electronApp) {
    let mainWindow;

    console.log('Waiting for main window...');
    for (let i = 0; i < 30; i++) {
        const windows = await electronApp.windows();
        for (const win of windows) {
            const url = win.url();
            if (url.includes('index.html') && !url.includes('screen=help')) {
                mainWindow = win;
                break;
            }
        }
        if (mainWindow) break;
        await new Promise(r => setTimeout(r, 1000));
    }

    if (!mainWindow) throw new Error('Main window not found');

    // Force Spanish locale in localStorage
    await mainWindow.evaluate(() => {
        window.localStorage.setItem('selectedLocale', 'es');
    });

    console.log('Main window found and Spanish locale set.');
    return mainWindow;
}

/**
 * Setup mock dialogs for Electron and web context
 * @param {import('@playwright/test').ElectronApplication} electronApp
 * @param {import('@playwright/test').Page} mainWindow
 */
async function setupDialogMocks(electronApp, mainWindow) {
    // Mock Electron native dialogs
    await electronApp.evaluate(async (Electron) => {
        const { dialog } = Electron;
        dialog.showMessageBox = async (browserWindow, options) => {
            const opt = (options && options.message) ? options : (typeof browserWindow === 'object' ? browserWindow : {});
            console.log('TEST MOCK (Electron): Dialog opened:', opt.message);
            // Accept exit dialogs (Spanish or English)
            if (opt.message && (opt.message.toLowerCase().includes('salir') || opt.message.toLowerCase().includes('exit'))) {
                return { response: 1 };
            }
            return { response: 0 };
        };
    });

    // Handle web-level dialogs
    mainWindow.on('dialog', async dialog => {
        console.log(`TEST MOCK (Web Context): Dialog: [${dialog.type()}] "${dialog.message()}"`);
        try {
            await dialog.accept();
        } catch (e) {
            console.log('Web dialog already closed:', e.message);
        }
    });
}

/**
 * Ensure locale is set to Spanish at the start of a test
 * This should be called after getting the main window
 * @param {import('@playwright/test').Page} mainWindow
 */
async function ensureSpanishLocale(mainWindow) {
    const currentLocale = await mainWindow.evaluate(() => {
        return window.localStorage.getItem('selectedLocale');
    });

    if (currentLocale !== 'es') {
        console.log(`Current locale is '${currentLocale}', setting to Spanish...`);
        await mainWindow.evaluate(() => {
            window.localStorage.setItem('selectedLocale', 'es');
        });
        // Reload the page to apply the locale change
        await mainWindow.reload();
        await mainWindow.waitForTimeout(3000);
        console.log('Locale set to Spanish and page reloaded.');
    } else {
        console.log('Locale is already Spanish.');
    }
}

/**
 * Close the application gracefully
 * @param {import('@playwright/test').ElectronApplication} electronApp
 * @param {import('@playwright/test').Page} mainWindow
 */
async function closeApplication(electronApp, mainWindow) {
    console.log('Triggering exit...');

    // Use ID selector which works regardless of language
    const exitButton = mainWindow.locator('#buttonSalir');
    await exitButton.waitFor({ state: 'visible', timeout: 10000 });

    const closePromise = electronApp.waitForEvent('close');
    await exitButton.click({ noWaitAfter: true });

    console.log('Exit button clicked. Waiting for app closure...');
    try {
        await closePromise;
    } catch (e) {
        // Ignore error
    }
    await electronApp.close();
    console.log('Application closed.');
}

module.exports = {
    getMainWindowWithSpanishLocale,
    setupDialogMocks,
    ensureSpanishLocale,
    closeApplication
};
