const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');
const { ensureSpanishLocale, setupDialogMocks, closeApplication } = require('./test-utils');

test('should change language correctly', async () => {
    test.setTimeout(120000);

    console.log('Launching Electron app...');
    const electronApp = await electron.launch({
        args: [path.join(__dirname, '../../main/main.js')],
    });

    let mainWindow;
    let testPassed = false;

    try {
        // Wait for main window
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

        // Setup dialog mocks
        await setupDialogMocks(electronApp, mainWindow);

        console.log('Main window found. Ensuring Spanish locale...');

        // Ensure we start with Spanish locale
        await ensureSpanishLocale(mainWindow);

        // Wait for the language menu to be visible
        await mainWindow.waitForSelector('language-menu', { timeout: 30000 });
        console.log('Language menu element found.');

        // Verify we're starting in Spanish
        const languageMenuText = mainWindow.locator('language-menu .navbar-link span:not(.icon)');
        const initialLanguage = await languageMenuText.textContent();
        console.log(`Initial language: ${initialLanguage}`);

        // Ensure initial language is Spanish
        expect(initialLanguage?.trim()).toBe('Español');

        // ======== TEST: Change language to English ========
        console.log('\n>>> TEST: Changing language to English <<<');

        // Use JavaScript to click the language option directly
        await mainWindow.evaluate(() => {
            const items = document.querySelectorAll('language-menu .navbar-dropdown .navbar-item');
            for (const item of items) {
                if (item.textContent.trim() === 'English') {
                    item.click();
                    break;
                }
            }
        });

        console.log('Clicked English option. Waiting for confirmation modal...');

        // Wait for confirmation modal to appear
        const modal = mainWindow.locator('.modal.is-active');
        await modal.waitFor({ state: 'visible', timeout: 10000 });
        console.log('Confirmation modal appeared.');

        // Click confirm button (is-danger)
        const confirmButton = modal.locator('button.is-danger');
        await confirmButton.click();

        console.log('Confirmed language change. Waiting for update...');
        await mainWindow.waitForTimeout(3000);

        // Verify language changed to English
        const newLanguage = await languageMenuText.textContent();
        console.log(`New language: ${newLanguage}`);
        expect(newLanguage?.trim()).toBe('English');

        console.log('Language changed to English successfully!');
        testPassed = true;

    } finally {
        // ======== CLEANUP: Always restore Spanish locale ========
        console.log('\n>>> CLEANUP: Restoring Spanish locale <<<');

        if (mainWindow) {
            try {
                // Force Spanish locale via localStorage (most reliable method)
                await mainWindow.evaluate(() => {
                    window.localStorage.setItem('selectedLocale', 'es');
                });
                console.log('Spanish locale restored via localStorage.');

                // Also try to change via UI if we're in English
                const currentLang = await mainWindow.locator('language-menu .navbar-link span:not(.icon)').textContent();
                if (currentLang?.trim() === 'English') {
                    console.log('Attempting UI-based language restoration...');

                    await mainWindow.evaluate(() => {
                        const items = document.querySelectorAll('language-menu .navbar-dropdown .navbar-item');
                        for (const item of items) {
                            if (item.textContent.trim() === 'Español') {
                                item.click();
                                break;
                            }
                        }
                    });

                    // Wait for and accept confirmation modal
                    const modal = mainWindow.locator('.modal.is-active');
                    try {
                        await modal.waitFor({ state: 'visible', timeout: 5000 });
                        const confirmButton = modal.locator('button.is-danger');
                        await confirmButton.click();
                        await mainWindow.waitForTimeout(2000);
                        console.log('Language restored via UI.');
                    } catch (e) {
                        console.log('Could not restore via UI, localStorage change will take effect on next launch.');
                    }
                }
            } catch (restoreError) {
                console.log('Error during locale restoration:', restoreError.message);
                // Even if UI restoration fails, localStorage is set, so next test will start in Spanish
            }
        }

        // Close the application
        if (mainWindow && electronApp) {
            try {
                await closeApplication(electronApp, mainWindow);
            } catch (closeError) {
                console.log('Error closing application:', closeError.message);
                await electronApp.close();
            }
        }

        if (testPassed) {
            console.log('Test completed successfully.');
        } else {
            console.log('Test failed but cleanup was performed.');
        }
    }
});
