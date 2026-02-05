const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');
const { ensureSpanishLocale, setupDialogMocks, closeApplication } = require('./test-utils');

test('should open help window and manual window correctly', async () => {
    // Increase timeout for this test
    test.setTimeout(120000);

    console.log('Launching Electron app...');
    const electronApp = await electron.launch({
        args: [path.join(__dirname, '../../main/main.js')],
    });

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

    // Setup dialog mocks and ensure Spanish locale
    await setupDialogMocks(electronApp, mainWindow);
    await ensureSpanishLocale(mainWindow);

    console.log('Main window found. Waiting for page to be ready...');

    // Wait for the help menu to be visible (indicates page is loaded)
    await mainWindow.waitForSelector('help-menu', { timeout: 30000 });
    console.log('Help menu element found.');

    // ======== TEST 1: Open Help Window ========
    console.log('\n>>> TEST 1: Opening Help Window <<<');

    // Click on "Help" option using JavaScript (more reliable than hover)
    await mainWindow.evaluate(() => {
        const items = document.querySelectorAll('help-menu .navbar-dropdown .navbar-item');
        if (items.length > 0) {
            items[0].click(); // First item is "Help"
        }
    });

    console.log('Clicked Help option. Waiting for help window...');

    // Wait for the help window to open
    let helpWindow = null;
    for (let i = 0; i < 20; i++) {
        const windows = await electronApp.windows();
        for (const win of windows) {
            const url = win.url();
            if (url.includes('screen=help')) {
                helpWindow = win;
                break;
            }
        }
        if (helpWindow) break;
        await new Promise(r => setTimeout(r, 500));
    }

    expect(helpWindow).not.toBeNull();
    console.log('Help window opened successfully!');

    // Verify help window contains help iframe
    await helpWindow.waitForSelector('echidnaml-help-screen', { timeout: 15000 });
    const helpIframe = helpWindow.locator('echidnaml-help-screen iframe');
    await helpIframe.waitFor({ state: 'visible', timeout: 15000 });
    console.log('Help content loaded correctly.');

    // Close help window
    await helpWindow.close();
    console.log('Help window closed.');

    // Wait for window to close
    await new Promise(r => setTimeout(r, 1000));

    // ======== TEST 2: Open Manual Window ========
    console.log('\n>>> TEST 2: Opening Manual Window <<<');

    // Click on "Manual" option using JavaScript (more reliable than hover)
    await mainWindow.evaluate(() => {
        const items = document.querySelectorAll('help-menu .navbar-dropdown .navbar-item');
        if (items.length > 1) {
            items[1].click(); // Second item is "Manual"
        }
    });

    console.log('Clicked Manual option. Waiting for manual window...');

    // Wait for the manual window to open
    let manualWindow = null;
    for (let i = 0; i < 20; i++) {
        const windows = await electronApp.windows();
        for (const win of windows) {
            const url = win.url();
            if (url.includes('rea.echidna.es/manual')) {
                manualWindow = win;
                break;
            }
        }
        if (manualWindow) break;
        await new Promise(r => setTimeout(r, 500));
    }

    expect(manualWindow).not.toBeNull();
    console.log('Manual window opened successfully!');

    // Verify the manual URL is correct
    const manualUrl = manualWindow.url();
    expect(manualUrl).toContain('rea.echidna.es/manual');
    console.log('Manual URL verified:', manualUrl);

    // Close manual window
    await manualWindow.close();
    console.log('Manual window closed.');

    // ======== CLEANUP ========
    console.log('\nAll tests passed. Closing application...');
    await closeApplication(electronApp, mainWindow);
    console.log('Test completed successfully.');
});
