const { test } = require('@playwright/test');
const {
    launchApp,
    ensureSpanishLocale,
    setupDialogMocks,
    closeApplication,
    waitForScratchReady,
    requireBoard
} = require('./test-utils');

test('should iterate through multiple examples, run them, and exit', async () => {
    requireBoard();
    test.setTimeout(180000);

    const { electronApp, mainWindow } = await launchApp();

    try {
        await setupDialogMocks(electronApp, mainWindow);
        await ensureSpanishLocale(mainWindow);

        console.log('Waiting for Scratch iframe...');
        const scratchFrame = await waitForScratchReady(mainWindow);

        const examplesPattern = [
            /00.*Hola.*Mundo/i,
            /01.*Fade/i,
            /04.*Sensor.*Luz/i,
            /07.*Dice.*Temperatura/i,
            /08.*RGB.*Anidado/i,
            /08.*Term.*metro.*RGB/i
        ];

        for (const pattern of examplesPattern) {
            console.log(`\n>>> STARTING TEST FOR: ${pattern} <<<`);

            const fileMenu = scratchFrame.locator('text=/File|Archivo/').first();
            await fileMenu.click();

            const examplesItem = scratchFrame.locator('text=/Examples|Ejemplos/').first();
            await examplesItem.waitFor({ state: 'visible', timeout: 10000 });
            await examplesItem.click();

            const exampleItem = scratchFrame.locator(`text=${pattern}`).first();
            await exampleItem.waitFor({ state: 'visible', timeout: 20000 });
            await exampleItem.click();

            const greenFlag = scratchFrame.locator('img[title="Go"], img[title="Ir"], img[class*="green-flag"], img[src*="green-flag"]').first();
            await greenFlag.waitFor({ state: 'visible', timeout: 15000 });
            await greenFlag.click();

            const stopButton = scratchFrame.locator('img[title="Stop"], img[title="Parar"], img[class*="stop-all"], img[src*="stop-all"]').first();
            await stopButton.waitFor({ state: 'visible', timeout: 15000 });
            await stopButton.click();
        }
    } finally {
        await closeApplication(electronApp, mainWindow);
    }
});
