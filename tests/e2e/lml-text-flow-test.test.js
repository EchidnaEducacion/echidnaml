const { test, expect } = require('@playwright/test');
const {
    launchApp,
    ensureSpanishLocale,
    setupDialogMocks,
    closeApplication,
    waitForScratchReady,
    waitForEditorReady,
    switchAppPane
} = require('./test-utils');

test('should create a text model in LearningML and test it in Scratch', async () => {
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
        await editorFrame.locator('text=/LML-Modelo_texto/i').first().click();

        const learnButton = editorFrame.locator('text=/Aprender a reconocer textos|Learn to recognize texts/i').first();
        await learnButton.waitFor({ state: 'visible', timeout: 30000 });
        await learnButton.click();

        const learnedSnackbar = editorFrame.locator('text=/Ya aprendí|I already learned/i').first();
        await learnedSnackbar.waitFor({ state: 'visible', timeout: 60000 });

        const testInput = editorFrame.locator('input[name="testText"]').first();
        await testInput.waitFor({ state: 'visible', timeout: 30000 });
        await testInput.fill('No veo nada');

        const checkButton = editorFrame.locator('text=/Comprobar|Check/i').first();
        await checkButton.click();

        const resultText = editorFrame.locator('li').filter({ hasText: /Enciende.*\d+.*%/ }).first();
        await resultText.waitFor({ state: 'visible', timeout: 15000 });

        const confidenceResult = await resultText.textContent();
        const percentMatch = confidenceResult?.match(/(\d+(?:\.\d+)?)\s*%/);
        if (!percentMatch) {
            throw new Error('Could not extract confidence percentage from result');
        }

        const confidence = parseFloat(percentMatch[1]);
        expect(confidence).toBeGreaterThan(50);

        await switchAppPane(mainWindow, 'scratch');
        const scratchFrame = await waitForScratchReady(mainWindow);

        await scratchFrame.locator('text=/File|Archivo/').first().click();
        await scratchFrame.locator('text=/Examples|Ejemplos/').first().click();
        await scratchFrame.locator('text=/LML-Modelo_texto/i').first().click();

        const greenFlag = scratchFrame.locator('img[title="Go"], img[title="Ir"], img[class*="green-flag"], img[src*="green-flag"]').first();
        await greenFlag.waitFor({ state: 'visible', timeout: 15000 });
        await greenFlag.click();

        const scratchInput = scratchFrame.locator('input[class*="question"], input[class*="ask"], input[type="text"]').first();
        await scratchInput.waitFor({ state: 'visible', timeout: 15000 });
        await scratchInput.fill('No veo nada');
        await scratchInput.press('Enter');

        const stopButton = scratchFrame.locator('img[title="Stop"], img[title="Parar"], img[class*="stop-all"], img[src*="stop-all"]').first();
        await stopButton.waitFor({ state: 'visible', timeout: 15000 });
        await stopButton.click();
    } finally {
        await closeApplication(electronApp, mainWindow);
    }
});
