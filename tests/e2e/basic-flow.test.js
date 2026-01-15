const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('should open "00 Hola Mundo" example, click green flag, wait, stop and exit', async () => {
    const electronApp = await electron.launch({
        args: [path.join(__dirname, '../../main/main.js')],
    });

    // Mock dialog.showMessageBox to always return "Salir" (1)
    await electronApp.evaluate(async ({ dialog }) => {
        dialog.showMessageBox = async () => {
            // Small delay to allow playwright to stay in sync
            await new Promise(r => setTimeout(r, 100));
            return { response: 1 };
        };
    });

    let window;
    for (let i = 0; i < 20; i++) {
        const windows = await electronApp.windows();
        for (const win of windows) {
            const title = await win.title();
            if (title.includes('EchidnaML')) {
                window = win;
                break;
            }
        }
        if (window) break;
        await new Promise(r => setTimeout(r, 1000));
    }

    if (!window) throw new Error('Main window not found');

    console.log('Main window found. Waiting for Scratch iframe...');
    const iframeElement = await window.waitForSelector('#iEchidnaBlocks', { timeout: 30000 });
    await window.waitForTimeout(5000);
    const scratchFrame = await iframeElement.contentFrame();
    if (!scratchFrame) throw new Error('Scratch iframe content frame not found');

    console.log('Scratch iframe ready. Clicking "File" menu...');
    const fileMenu = scratchFrame.locator('text=/File|Archivo/');
    await fileMenu.waitFor({ state: 'visible', timeout: 15000 });
    await fileMenu.click();

    console.log('"File" menu clicked. Clicking "Examples" item...');
    const examplesItem = scratchFrame.locator('text=/Examples|Ejemplos/');
    await examplesItem.waitFor({ state: 'visible', timeout: 5000 });
    await examplesItem.click();

    console.log('"Examples" item clicked. Selecting "00 Hola Mundo"...');
    const exampleItem = scratchFrame.locator('text=00 Hola Mundo');
    await exampleItem.waitFor({ state: 'visible', timeout: 5000 });
    await exampleItem.click();

    console.log('Example selected. Clicking green flag...');
    const greenFlag = scratchFrame.locator('img[title="Go"], img[title="Ir"], img[class*="green-flag"], img[src*="green-flag"]');
    await greenFlag.waitFor({ state: 'visible', timeout: 10000 });
    await greenFlag.click();

    console.log('Green flag clicked! Running for 5 seconds...');
    await window.waitForTimeout(5000);

    console.log('Stopping execution...');
    const stopButton = scratchFrame.locator('img[title="Stop"], img[title="Parar"], img[class*="stop-all"], img[src*="stop-all"]');
    await stopButton.waitFor({ state: 'visible', timeout: 10000 });
    await stopButton.click();

    console.log('Execution stopped. Clicking exit button...');

    // To avoid protocol errors during app quit, we perform the click 
    // and then close the session via Playwright API which is more stable for tests.
    await window.click('#buttonSalir', { noWaitAfter: true });

    await window.waitForTimeout(500);
    await electronApp.close();
    console.log('Test completed successfully.');
});
