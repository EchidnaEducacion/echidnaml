const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('should change language correctly', async () => {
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
                return { response: 1 };
            }
            return { response: 0 };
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

    mainWindow.on('dialog', async dialog => {
        console.log(`TEST MOCK (Web Context): Dialog: [${dialog.type()}] "${dialog.message()}"`);
        try {
            await dialog.accept();
        } catch (e) {
            console.log('Web dialog already closed:', e.message);
        }
    });

    console.log('Main window found. Waiting for page to be ready...');

    // Wait for the language menu to be visible
    await mainWindow.waitForSelector('language-menu', { timeout: 30000 });
    console.log('Language menu element found.');

    // Get initial language from the menu text
    const languageMenuText = mainWindow.locator('language-menu .navbar-link span:not(.icon)');
    const initialLanguage = await languageMenuText.textContent();
    console.log(`Initial language: ${initialLanguage}`);

    // ======== TEST: Change language ========
    console.log('\n>>> TEST: Changing language <<<');

    // Select English (or another language different from current)
    const targetLanguage = initialLanguage?.trim() === 'English' ? 'Español' : 'English';
    console.log(`Selecting language: ${targetLanguage}`);

    // Use JavaScript to click the language option directly (more reliable than hover)
    await mainWindow.evaluate((lang) => {
        const items = document.querySelectorAll('language-menu .navbar-dropdown .navbar-item');
        for (const item of items) {
            if (item.textContent.trim() === lang) {
                item.click();
                break;
            }
        }
    }, targetLanguage);

    console.log('Clicked language option. Waiting for confirmation modal...');

    // Wait for confirmation modal to appear
    const modal = mainWindow.locator('.modal.is-active');
    await modal.waitFor({ state: 'visible', timeout: 10000 });
    console.log('Confirmation modal appeared.');

    // Click confirm button (is-danger)
    const confirmButton = modal.locator('button.is-danger');
    await confirmButton.click();

    console.log('Confirmed language change. Waiting for update...');

    // Wait for the language to update
    await mainWindow.waitForTimeout(2000);

    // Verify language changed
    const newLanguage = await languageMenuText.textContent();
    console.log(`New language: ${newLanguage}`);
    expect(newLanguage?.trim()).toBe(targetLanguage);

    console.log('Language change verified successfully!');

    // ======== RESTORE: Change back to original language ========
    console.log('\n>>> Restoring original language <<<');

    await mainWindow.evaluate((lang) => {
        const items = document.querySelectorAll('language-menu .navbar-dropdown .navbar-item');
        for (const item of items) {
            if (item.textContent.trim() === lang) {
                item.click();
                break;
            }
        }
    }, initialLanguage?.trim());

    // Wait for confirmation modal and confirm
    await modal.waitFor({ state: 'visible', timeout: 10000 });
    await confirmButton.click();
    await mainWindow.waitForTimeout(2000);

    // Verify language restored
    const restoredLanguage = await languageMenuText.textContent();
    console.log(`Restored language: ${restoredLanguage}`);
    expect(restoredLanguage?.trim()).toBe(initialLanguage?.trim());

    console.log('Language restored successfully!');

    // ======== CLEANUP ========
    console.log('\nTest passed. Triggering exit...');

    const exitButton = mainWindow.locator('#buttonSalir');
    await exitButton.waitFor({ state: 'visible', timeout: 10000 });

    const closePromise = electronApp.waitForEvent('close');
    await exitButton.click({ noWaitAfter: true });

    try {
        await closePromise;
    } catch (e) {
        // Ignore
    }
    await electronApp.close();
    console.log('Test completed successfully.');
});
