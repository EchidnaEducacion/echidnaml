const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('should open "00 Hola Mundo" example and click green flag', async () => {
    const electronApp = await electron.launch({
        args: [path.join(__dirname, '../../main/main.js')],
    });

    let window;
    for (let i = 0; i < 20; i++) {
        const windows = await electronApp.windows();
        for (const win of windows) {
            const title = await win.title();
            const url = win.url();
            if (title.includes('EchidnaML') && url.includes('index.html')) {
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

    // 1. Click "File" (Archivo)
    const fileMenu = scratchFrame.locator('text=/File|Archivo/');
    await fileMenu.waitFor({ state: 'visible', timeout: 15000 });
    await fileMenu.click();

    console.log('"File" menu clicked. Clicking "Examples" item...');

    // 2. Click "Examples" (Ejemplos) inside File menu
    const examplesItem = scratchFrame.locator('text=/Examples|Ejemplos/');
    await examplesItem.waitFor({ state: 'visible', timeout: 5000 });
    await examplesItem.click();

    console.log('"Examples" item clicked. Selecting "00 Hola Mundo"...');

    // 3. Select "00 Hola Mundo"
    const exampleItem = scratchFrame.locator('text=00 Hola Mundo');
    await exampleItem.waitFor({ state: 'visible', timeout: 5000 });
    await exampleItem.click();

    console.log('Example selected. Clicking green flag...');

    // 4. Click Green Flag
    const greenFlag = scratchFrame.locator('img[title="Go"], img[title="Ir"]');
    await greenFlag.waitFor({ state: 'visible', timeout: 5000 });
    await greenFlag.click();

    console.log('Green flag clicked! Test successful.');
    await window.waitForTimeout(3000);
    await electronApp.close();
});
