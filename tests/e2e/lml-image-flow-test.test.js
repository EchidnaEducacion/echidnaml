const { test } = require('@playwright/test');
const {
    launchApp,
    ensureSpanishLocale,
    setupDialogMocks,
    closeApplication,
    waitForScratchReady,
    waitForEditorReady,
    switchAppPane
} = require('./test-utils');

test('should create an image model in LearningML and test it in Scratch', async () => {
    test.setTimeout(300000);

    const { electronApp, mainWindow } = await launchApp();

    try {
        await setupDialogMocks(electronApp, mainWindow);
        await ensureSpanishLocale(mainWindow);
        await waitForScratchReady(mainWindow);
        await switchAppPane(mainWindow, 'learningml');

        const editorFrame = await waitForEditorReady(mainWindow);

        await editorFrame.locator('text=/Archivo|File/').first().click();
        await editorFrame.locator('text=/Ejemplos|Examples/').first().click();
        await editorFrame.locator('text=/LML-Modelo_imagen/i').first().click();

        const learnButton = editorFrame.locator('text=/Aprender a reconocer imágenes|Learn to recognize images/i').first();
        await learnButton.waitFor({ state: 'visible', timeout: 30000 });
        await learnButton.click();

        const learnedSnackbar = editorFrame.locator('text=/Ya aprendí|I already learned/i').first();
        await learnedSnackbar.waitFor({ state: 'visible', timeout: 120000 });

        const cameraButton = editorFrame.locator('mat-icon:has-text("photo_camera")').first();
        await cameraButton.waitFor({ state: 'visible', timeout: 15000 });
        await cameraButton.click();

        const addPhotoButton = editorFrame.locator('app-ml-test-image-model app-ml-web-cam mat-icon:has-text("add_photo_alternate")').first();
        await addPhotoButton.waitFor({ state: 'visible', timeout: 15000 });
        await addPhotoButton.click();

        await editorFrame.locator('li').filter({ hasText: /azul.*\d+.*%/i }).first().waitFor({ state: 'visible', timeout: 15000 });
        await editorFrame.locator('li').filter({ hasText: /amarillo.*\d+.*%/i }).first().waitFor({ state: 'visible', timeout: 15000 });

        await switchAppPane(mainWindow, 'scratch');
        const scratchFrame = await waitForScratchReady(mainWindow);

        await scratchFrame.locator('text=/File|Archivo/').first().click();
        await scratchFrame.locator('text=/Examples|Ejemplos/').first().click();
        await scratchFrame.locator('text=/LML-Modelo_imagen/i').first().click();

        const greenFlag = scratchFrame.locator('img[title="Go"], img[title="Ir"], img[class*="green-flag"], img[src*="green-flag"]').first();
        await greenFlag.waitFor({ state: 'visible', timeout: 15000 });
        await greenFlag.click();

        await mainWindow.keyboard.press('Space');

        const stopButton = scratchFrame.locator('img[title="Stop"], img[title="Parar"], img[class*="stop-all"], img[src*="stop-all"]').first();
        await stopButton.waitFor({ state: 'visible', timeout: 15000 });
        await stopButton.click();
    } finally {
        await closeApplication(electronApp, mainWindow);
    }
});
