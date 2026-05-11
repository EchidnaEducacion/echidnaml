const { test, expect } = require('@playwright/test');
const {
    clickDropdownItem,
    launchApp,
    ensureSpanishLocale,
    setupDialogMocks,
    closeApplication,
    waitForElectronWindow,
    waitForGuiReady
} = require('./test-utils');

test('should open help window and manual window correctly', async () => {
    test.setTimeout(120000);

    const { electronApp, mainWindow } = await launchApp();

    try {
        await setupDialogMocks(electronApp, mainWindow);
        await ensureSpanishLocale(mainWindow);
        await waitForGuiReady(mainWindow);
        await mainWindow.locator('help-menu').waitFor({ state: 'visible', timeout: 30000 });

        const helpWindowPromise = waitForElectronWindow(electronApp, win => win.url().includes('screen=help'));
        await clickDropdownItem(mainWindow, 'help-menu', /Help|Ayuda/i);
        const helpWindow = await helpWindowPromise;

        await helpWindow.waitForSelector('echidnaml-help-screen', { timeout: 15000 });
        await helpWindow.locator('echidnaml-help-screen iframe').waitFor({ state: 'visible', timeout: 15000 });
        await helpWindow.close();

        const manualWindowPromise = waitForElectronWindow(electronApp, win => win.url().includes('rea.echidna.es/manual'));
        await clickDropdownItem(mainWindow, 'help-menu', /Manual/i);
        const manualWindow = await manualWindowPromise;

        await expect.poll(() => manualWindow.url(), { timeout: 15000 }).toContain('rea.echidna.es/manual');
        await manualWindow.close();
    } finally {
        await closeApplication(electronApp, mainWindow);
    }
});
