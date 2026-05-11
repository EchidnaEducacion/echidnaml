const { test, expect } = require('@playwright/test');
const {
    launchApp,
    ensureSpanishLocale,
    setupDialogMocks,
    closeApplication,
    ensureAppScreen,
    seedCameraMenu
} = require('./test-utils');

test('should change camera correctly when multiple cameras available', async () => {
    test.setTimeout(120000);

    const { electronApp, mainWindow } = await launchApp();

    try {
        await setupDialogMocks(electronApp, mainWindow);
        await ensureSpanishLocale(mainWindow);
        await ensureAppScreen(mainWindow, 'scratch');
        await seedCameraMenu(mainWindow);

        const cameraMenuIcon = mainWindow.locator('camera-menu .navbar-link').first();
        await cameraMenuIcon.hover();

        const cameraDropdown = mainWindow.locator('camera-menu .navbar-dropdown').first();
        await cameraDropdown.waitFor({ state: 'visible', timeout: 10000 });

        const cameraItems = cameraDropdown.locator('.navbar-item');
        await expect(cameraItems).toHaveCount(3);

        const initialCamera = cameraDropdown.locator('.navbar-item.is-active').first();
        await expect(initialCamera).toHaveText(/Test Camera 1/);

        const targetCamera = cameraDropdown.locator('.navbar-item').filter({ hasText: 'Test Camera 2' }).first();
        await targetCamera.click();

        await expect.poll(async () => {
            return mainWindow.evaluate(() => window.localStorage.getItem('selectedCameraId'));
        }, { timeout: 10000 }).toBe('camera2');

        await cameraMenuIcon.hover();
        await expect(cameraDropdown.locator('.navbar-item.is-active').first()).toHaveText(/Test Camera 2/);
    } finally {
        await closeApplication(electronApp, mainWindow);
    }
});
