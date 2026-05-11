const { test, expect } = require('@playwright/test');
const {
    launchApp,
    ensureSpanishLocale,
    setupDialogMocks,
    closeApplication,
    waitForGuiReady
} = require('./test-utils');

test('should change language correctly', async () => {
    test.setTimeout(120000);

    const { electronApp, mainWindow } = await launchApp();
    let testPassed = false;

    try {
        await setupDialogMocks(electronApp, mainWindow);
        await ensureSpanishLocale(mainWindow);
        await waitForGuiReady(mainWindow);
        await mainWindow.waitForSelector('language-menu', { timeout: 30000 });

        const languageMenuText = mainWindow.locator('language-menu .navbar-link span:not(.icon)');
        await expect(languageMenuText).toHaveText('Español');

        await mainWindow.evaluate(() => {
            const option = document.querySelector('language-menu .navbar-dropdown .navbar-item[locale="en"]');
            if (!option) {
                throw new Error('Language option locale="en" not found');
            }
            option.click();
        });
        const modal = mainWindow.locator('.modal.is-active');
        await modal.waitFor({ state: 'visible', timeout: 10000 });

        const confirmButton = modal.locator('button.is-danger');
        await confirmButton.click();

        await expect.poll(async () => {
            return mainWindow.evaluate(() => window.localStorage.getItem('selectedLocale'));
        }, { timeout: 15000 }).toBe('en');
        await expect(languageMenuText).toHaveText('English', { timeout: 15000 });
        testPassed = true;
    } finally {
        if (mainWindow) {
            try {
                const currentLang = await mainWindow.locator('language-menu .navbar-link span:not(.icon)').textContent();
                if (currentLang?.trim() === 'English') {
                    await mainWindow.evaluate(() => {
                        const option = document.querySelector('language-menu .navbar-dropdown .navbar-item[locale="es"]');
                        if (!option) {
                            throw new Error('Language option locale="es" not found');
                        }
                        option.click();
                    });

                    const modal = mainWindow.locator('.modal.is-active');
                    await modal.waitFor({ state: 'visible', timeout: 5000 });
                    await modal.locator('button.is-danger').click();
                    await expect.poll(async () => {
                        return mainWindow.evaluate(() => window.localStorage.getItem('selectedLocale'));
                    }, { timeout: 15000 }).toBe('es');
                }
            } catch (restoreError) {
                await mainWindow.evaluate(() => {
                    window.localStorage.setItem('selectedLocale', 'es');
                });
            }
        }

        if (mainWindow && electronApp) {
            try {
                await closeApplication(electronApp, mainWindow);
            } catch (closeError) {
                await electronApp.close();
            }
        }
    }

    expect(testPassed).toBe(true);
});
