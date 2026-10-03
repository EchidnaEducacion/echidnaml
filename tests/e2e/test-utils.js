/**
 * Utility functions for E2E tests
 */

const path = require('path');
const { _electron: electron, expect, test } = require('@playwright/test');

/**
 * Wait for the main window to be ready and set Spanish locale
 * @param {import('@playwright/test').ElectronApplication} electronApp
 * @returns {Promise<import('@playwright/test').Page>}
 */
async function waitForMainWindow(electronApp) {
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

    console.log('Main window found.');
    return mainWindow;
}

/**
 * Launch the Electron application and wait for the main window
 * @returns {Promise<{electronApp: import('@playwright/test').ElectronApplication, mainWindow: import('@playwright/test').Page}>}
 */
async function launchApp() {
    console.log('Launching Electron app...');
    const appPath = path.join(__dirname, '../../main/main.js');
    const launchArgs = process.platform === 'linux'
        ? ['--no-sandbox', '--disable-setuid-sandbox', appPath]
        : [appPath];

    const electronApp = await electron.launch({
        args: launchArgs,
    });

    const mainWindow = await waitForMainWindow(electronApp);
    await dismissBoardModals(mainWindow);
    return { electronApp, mainWindow };
}

/**
 * Close the "board not found" / "board disconnected" modals automatically.
 * They can appear at any moment when no board is connected and would block clicks.
 * @param {import('@playwright/test').Page} mainWindow
 */
async function dismissBoardModals(mainWindow) {
    const boardModal = mainWindow.locator('echidnaml-modal-message .modal.is-active');
    await mainWindow.addLocatorHandler(boardModal, async (modal) => {
        console.log('Closing board modal (no Echidna board connected).');
        await modal.locator('button.delete').click();
    });
}

/**
 * Skip the current test when no Echidna board is connected.
 * Board detection is done once in global-setup.js (E2E_BOARD_CONNECTED).
 */
function requireBoard() {
    test.skip(process.env.E2E_BOARD_CONNECTED !== '1', 'Requiere una placa Echidna conectada por USB');
}

/**
 * Wait for the main GUI shell to be rendered
 * @param {import('@playwright/test').Page} mainWindow
 */
async function waitForGuiReady(mainWindow) {
    await mainWindow.waitForSelector('echidnaml-gui', { timeout: 45000 });
    await mainWindow.waitForSelector('echidnaml-buttons', { timeout: 30000 });
}

/**
 * Ensure the app screen is active with the requested pane visible
 * @param {import('@playwright/test').Page} mainWindow
 * @param {'scratch'|'learningml'} target
 */
async function ensureAppScreen(mainWindow, target = 'scratch') {
    await waitForGuiReady(mainWindow);

    const hasAppScreen = await mainWindow.evaluate(() => {
        const gui = document.querySelector('echidnaml-gui');
        return Boolean(gui && gui.screen === 'app');
    });

    if (!hasAppScreen) {
        const cardScreen = target === 'scratch' ? 'scratch' : 'lml';
        const cardImage = mainWindow.locator(`echidnaml-app-card[screen="${cardScreen}"] .card-image`);
        await cardImage.waitFor({ state: 'visible', timeout: 15000 });
        await cardImage.click();
    }

    const expectedScratchVisible = target === 'scratch';
    await mainWindow.waitForFunction((expected) => {
        const gui = document.querySelector('echidnaml-gui');
        return Boolean(gui && gui.screen === 'app' && gui.scratchVisible === expected);
    }, expectedScratchVisible, { timeout: 30000 });
}

/**
 * Ensure Scratch is visible and ready
 * @param {import('@playwright/test').Page} mainWindow
 * @returns {Promise<import('@playwright/test').Frame>}
 */
async function waitForScratchReady(mainWindow) {
    await ensureAppScreen(mainWindow, 'scratch');
    const iframeElement = mainWindow.locator('#iEchidnaBlocks');
    await iframeElement.waitFor({ state: 'visible', timeout: 45000 });
    await expect(iframeElement).not.toHaveClass(/hidden-iframe/, { timeout: 30000 });

    const scratchFrame = await iframeElement.elementHandle().then(handle => handle?.contentFrame());
    if (!scratchFrame) throw new Error('Scratch iframe content frame not found');

    await scratchFrame.locator('text=/File|Archivo/').first().waitFor({ state: 'visible', timeout: 45000 });
    return scratchFrame;
}

/**
 * Ensure LearningML is visible and ready
 * @param {import('@playwright/test').Page} mainWindow
 * @returns {Promise<import('@playwright/test').Frame>}
 */
async function waitForEditorReady(mainWindow) {
    await ensureAppScreen(mainWindow, 'learningml');
    const iframeElement = mainWindow.locator('#iEditor');
    await iframeElement.waitFor({ state: 'visible', timeout: 45000 });
    await expect(iframeElement).not.toHaveClass(/hidden-iframe/, { timeout: 30000 });

    const editorFrame = await iframeElement.elementHandle().then(handle => handle?.contentFrame());
    if (!editorFrame) throw new Error('LearningML iframe content frame not found');

    await editorFrame.locator('text=/Archivo|File/').first().waitFor({ state: 'visible', timeout: 45000 });
    return editorFrame;
}

/**
 * Open the top launch button and switch panes inside the app screen
 * @param {import('@playwright/test').Page} mainWindow
 * @param {'scratch'|'learningml'} target
 */
async function switchAppPane(mainWindow, target) {
    const buttonText = target === 'scratch'
        ? /Ir a EchidnaBlocks|Go to EchidnaBlocks/i
        : /Ir a LearningML|Go to LearningML/i;

    const launchButton = mainWindow.locator('echidnaml-buttons button').filter({ hasText: buttonText }).first();
    await launchButton.waitFor({ state: 'visible', timeout: 15000 });
    await launchButton.click();

    await ensureAppScreen(mainWindow, target);
}

/**
 * Open a hover menu and click one visible item
 * @param {import('@playwright/test').Page} mainWindow
 * @param {string} menuSelector
 * @param {RegExp|string} itemText
 */
async function clickDropdownItem(mainWindow, menuSelector, itemText) {
    const menuRoot = mainWindow.locator(menuSelector).first();
    await menuRoot.waitFor({ state: 'visible', timeout: 15000 });

    const menuButton = mainWindow.locator(`button:has(${menuSelector})`).first();
    if (await menuButton.isVisible().catch(() => false)) {
        await menuButton.hover();
    }

    const menuLink = mainWindow.locator(`${menuSelector} .navbar-link`).first();
    await menuLink.waitFor({ state: 'visible', timeout: 15000 });
    await menuRoot.hover();
    await menuLink.hover();

    const dropdown = mainWindow.locator(`${menuSelector} .navbar-dropdown`).first();
    await dropdown.waitFor({ state: 'attached', timeout: 10000 });

    const item = dropdown.locator('.navbar-item').filter({ hasText: itemText }).first();
    const itemCount = await item.count();
    if (itemCount === 0) {
        throw new Error(`Dropdown item not found in ${menuSelector}`);
    }

    if (await item.isVisible().catch(() => false)) {
        await item.click();
        return;
    }

    const textMatcher = itemText instanceof RegExp ? itemText.source : itemText;
    const isRegex = itemText instanceof RegExp;
    await mainWindow.evaluate(({ menuSelector: selector, textMatcher: matcher, isRegex: useRegex }) => {
        const root = document.querySelector(selector);
        if (!root) {
            throw new Error(`Menu root not found: ${selector}`);
        }

        const items = Array.from(root.querySelectorAll('.navbar-dropdown .navbar-item'));
        const target = items.find(node => {
            const text = node.textContent?.trim() || '';
            return useRegex ? new RegExp(matcher).test(text) : text === matcher;
        });

        if (!target) {
            throw new Error(`Menu item not found in ${selector}`);
        }

        target.click();
    }, { menuSelector, textMatcher, isRegex });
}

/**
 * Wait for a specific Electron window to appear
 * @param {import('@playwright/test').ElectronApplication} electronApp
 * @param {(win: import('@playwright/test').Page) => boolean} predicate
 * @returns {Promise<import('@playwright/test').Page>}
 */
async function waitForElectronWindow(electronApp, predicate) {
    for (let i = 0; i < 40; i++) {
        const windows = await electronApp.windows();
        for (const win of windows) {
            if (predicate(win)) {
                return win;
            }
        }
        await new Promise(r => setTimeout(r, 250));
    }

    throw new Error('Expected Electron window not found');
}

/**
 * Provision a deterministic multi-camera state in the camera menu
 * @param {import('@playwright/test').Page} mainWindow
 */
async function seedCameraMenu(mainWindow) {
    await mainWindow.evaluate(() => {
        const gui = document.querySelector('echidnaml-gui');
        const cameraMenu = document.querySelector('camera-menu');
        const cameras = [
            { deviceId: 'camera1', label: 'Test Camera 1' },
            { deviceId: 'camera2', label: 'Test Camera 2' },
            { deviceId: 'camera3', label: 'Test Camera 3' }
        ];

        if (!gui || !cameraMenu) {
            throw new Error('Camera menu not available');
        }

        gui.camera.shouldShowSelector = true;
        gui.camera.applySelection(cameras[0]);

        cameraMenu.cameras = cameras;
        cameraMenu.loading = false;
        cameraMenu.selectedDeviceId = cameras[0].deviceId;
        cameraMenu.shouldShowSelector = true;
        cameraMenu.requestUpdate();

        cameraMenu.dispatchEvent(new CustomEvent('camera-selector-visibility-changed', {
            bubbles: true,
            composed: true,
            detail: { shouldShow: true }
        }));
    });

    const cameraButton = mainWindow.locator('camera-menu .navbar-link').first();
    await cameraButton.waitFor({ state: 'visible', timeout: 15000 });
}

/**
 * Wait for a locator to become visible, then return it
 * @param {import('@playwright/test').Locator} locator
 */
async function waitVisible(locator) {
    await locator.waitFor({ state: 'visible' });
    return locator;
}

/**
 * Wait for the main window to be ready and set Spanish locale
 * @param {import('@playwright/test').ElectronApplication} electronApp
 * @returns {Promise<import('@playwright/test').Page>}
 */
async function getMainWindowWithSpanishLocale(electronApp) {
    const mainWindow = await waitForMainWindow(electronApp);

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
    clickDropdownItem,
    ensureAppScreen,
    getMainWindowWithSpanishLocale,
    launchApp,
    setupDialogMocks,
    seedCameraMenu,
    switchAppPane,
    waitForEditorReady,
    waitForElectronWindow,
    waitForGuiReady,
    waitForMainWindow,
    waitForScratchReady,
    waitVisible,
    ensureSpanishLocale,
    closeApplication,
    requireBoard
};
