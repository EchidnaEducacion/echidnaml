const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('should iterate through multiple examples, run them, and exit', async () => {
    // Increase timeout for this long-running sequential test
    test.setTimeout(180000);

    console.log('Launching Electron app...');
    const electronApp = await electron.launch({
        args: [path.join(__dirname, '../../main/main.js')],
    });

    // 1. Mock Electron native dialogs
    await electronApp.evaluate(async (Electron) => {
        const { dialog } = Electron;
        dialog.showMessageBox = async (browserWindow, options) => {
            const opt = (options && options.message) ? options : (typeof browserWindow === 'object' ? browserWindow : {});
            console.log('TEST MOCK (Electron): Dialog opened:', opt.message);
            if (opt.message && opt.message.toLowerCase().includes('salir')) {
                return { response: 1 }; // Index for "Salir"
            }
            return { response: 0 }; // Usually "OK"
        };
    });

    let window;
    console.log('Waiting for main window...');
    for (let i = 0; i < 30; i++) {
        const windows = await electronApp.windows();
        for (const win of windows) {
            const url = win.url();
            if (url.includes('index.html')) {
                window = win;
                break;
            }
        }
        if (window) break;
        await new Promise(r => setTimeout(r, 1000));
    }

    if (!window) throw new Error('Main window not found');

    // 2. Handle web-level dialogs (window.confirm, window.alert)
    window.on('dialog', async dialog => {
        console.log(`TEST MOCK (Web Context): Dialog revealed: [${dialog.type()}] "${dialog.message()}"`);
        try {
            await dialog.accept();
            console.log('Web dialog accepted.');
        } catch (e) {
            console.log('Web dialog already closed or failed to accept:', e.message);
        }
    });

    console.log('Main window found. Waiting for Scratch iframe...');
    const iframeElement = await window.waitForSelector('#iEchidnaBlocks', { timeout: 45000 });

    // Wait for initial Scratch load
    await window.waitForTimeout(10000);

    const scratchFrame = await iframeElement.contentFrame();
    if (!scratchFrame) throw new Error('Scratch iframe content frame not found');

    // Using robust regex to handle accents, spaces and hyphens exactly as defined in examples.js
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

        console.log('Opening "File" menu...');
        const fileMenu = scratchFrame.locator('text=/File|Archivo/');
        await fileMenu.waitFor({ state: 'visible', timeout: 20000 });
        await fileMenu.click();

        console.log('Clicking "Examples" item...');
        const examplesItem = scratchFrame.locator('text=/Examples|Ejemplos/');
        await examplesItem.waitFor({ state: 'visible', timeout: 10000 });
        await examplesItem.click();

        console.log(`Selecting example matching "${pattern}"...`);
        const exampleItem = scratchFrame.locator(`text=${pattern}`);
        // Click with auto-scroll and higher timeout
        await exampleItem.waitFor({ state: 'visible', timeout: 20000 });
        await exampleItem.click();

        console.log('Clicked example. Waiting for load sequence...');
        await window.waitForTimeout(5000);

        console.log('Clicking green flag...');
        const greenFlag = scratchFrame.locator('img[title="Go"], img[title="Ir"], img[class*="green-flag"], img[src*="green-flag"]', { state: 'visible' }).first();
        await greenFlag.waitFor({ state: 'visible', timeout: 15000 });
        await greenFlag.click();

        console.log('Running for 2 seconds...');
        await window.waitForTimeout(2000);

        console.log('Stopping execution...');
        const stopButton = scratchFrame.locator('img[title="Stop"], img[title="Parar"], img[class*="stop-all"], img[src*="stop-all"]', { state: 'visible' }).first();
        await stopButton.waitFor({ state: 'visible', timeout: 15000 });
        await stopButton.click();

        console.log(`--- Finished test for: ${pattern} ---`);
        await window.waitForTimeout(1000);
    }

    console.log('\nAll examples tested successfully. Triggering exit...');

    const exitButton = window.locator('#buttonSalir');
    await exitButton.waitFor({ state: 'visible', timeout: 10000 });

    const closePromise = electronApp.waitForEvent('close');

    await exitButton.click({ noWaitAfter: true });

    console.log('Exit button clicked. Waiting for app closure...');
    try {
        await closePromise;
    } catch (e) {
        // Ignore error
    }
    await electronApp.close();
    console.log('Test completed successfully.');
});
