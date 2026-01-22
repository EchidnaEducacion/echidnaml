const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('should open help window and manual window correctly', async () => {
    // Increase timeout for this test
    test.setTimeout(120000);

    console.log('Launching Electron app...');
    const electronApp = await electron.launch({
        args: [path.join(__dirname, '../../main/main.js')],
    });

    // Mock Electron native dialogs
    await electronApp.evaluate(async (Electron) => {
        const { dialog } = Electron;
        dialog.showMessageBox = async (browserWindow, options) => {
            const opt = (options && options.message) ? options : (typeof browserWindow === 'object' ? browserWindow : {});
            console.log('TEST MOCK (Electron): Dialog opened:', opt.message);
            if (opt.message && opt.message.toLowerCase().includes('salir')) {
                return { response: 1 }; // Index for "Salir"
            }
            return { response: 0 }; // Usually "OK"
        };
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

    // Handle web-level dialogs (window.confirm, window.alert)
    mainWindow.on('dialog', async dialog => {
        console.log(`TEST MOCK (Web Context): Dialog revealed: [${dialog.type()}] "${dialog.message()}"`);
        try {
            await dialog.accept();
            console.log('Web dialog accepted.');
        } catch (e) {
            console.log('Web dialog already closed or failed to accept:', e.message);
        }
    });

    console.log('Main window found. Waiting for page to be ready...');

    // Wait for the help menu to be visible (indicates page is loaded)
    await mainWindow.waitForSelector('help-menu', { timeout: 30000 });
    console.log('Help menu element found.');

    // ======== TEST 1: Open Help Window ========
    console.log('\n>>> TEST 1: Opening Help Window <<<');

    // Click on the help menu icon to reveal dropdown
    const helpMenuIcon = mainWindow.locator('help-menu .navbar-link');
    await helpMenuIcon.waitFor({ state: 'visible', timeout: 10000 });

    // Hover to open dropdown and wait for it to appear
    await helpMenuIcon.hover();
    const helpDropdown = mainWindow.locator('help-menu .navbar-dropdown');
    await helpDropdown.waitFor({ state: 'visible', timeout: 10000 });

    // Click on "Help" option (first item in dropdown)
    const helpOption = helpDropdown.locator('.navbar-item').first();
    await helpOption.click();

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

    // Hover to open dropdown again
    await helpMenuIcon.hover();
    await helpDropdown.waitFor({ state: 'visible', timeout: 10000 });

    // Click on "Manual" option (second item in dropdown)
    const manualOption = helpDropdown.locator('.navbar-item').nth(1);
    await manualOption.click();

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
    console.log('\nAll tests passed. Triggering exit...');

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
    console.log('Test completed successfully.');
});
