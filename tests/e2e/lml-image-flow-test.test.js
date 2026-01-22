const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('should create an image model in LearningML and test it in Scratch', async () => {
    // Increase timeout for this long-running test
    test.setTimeout(300000);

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

    // Reset locale to Spanish to ensure consistent test behavior
    await window.evaluate(() => {
        window.localStorage.setItem('selectedLocale', 'es');
    });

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

    console.log('Main window found. Waiting for Scratch iframe to load...');
    await window.waitForSelector('#iEchidnaBlocks', { timeout: 45000 });

    // Wait for Scratch to fully load
    await window.waitForTimeout(10000);

    console.log('Clicking "Ir a LearningML" button...');
    // Click on "Ir a LearningML" button in the top menu
    const goToLmlButton = window.locator('text=/Ir a LearningML|Go to LearningML/i');
    await goToLmlButton.waitFor({ state: 'visible', timeout: 15000 });
    await goToLmlButton.click();

    console.log('Waiting for LearningML iframe to become visible...');
    const editorIframe = await window.waitForSelector('#iEditor', { timeout: 45000 });

    // Wait for LearningML editor to fully load
    await window.waitForTimeout(10000);

    const editorFrame = await editorIframe.contentFrame();
    if (!editorFrame) throw new Error('LearningML iframe content frame not found');

    console.log('LearningML loaded. Opening "Archivo" menu...');

    // Click on "Archivo" (File) menu
    const fileMenu = editorFrame.locator('text=/Archivo|File/').first();
    await fileMenu.waitFor({ state: 'visible', timeout: 30000 });
    await fileMenu.click();

    console.log('Clicking on "Ejemplos" (Examples)...');
    // Click on "Ejemplos" (Examples)
    const examplesItem = editorFrame.locator('text=/Ejemplos|Examples/');
    await examplesItem.waitFor({ state: 'visible', timeout: 10000 });
    await examplesItem.click();

    console.log('Selecting "LML 6-3: Modelo de Imagen" example...');
    // Select the image model example
    const imageModelExample = editorFrame.locator('text=/LML 6-3.*Modelo.*Imagen|LML 6-3.*Image.*Model/i');
    await imageModelExample.waitFor({ state: 'visible', timeout: 10000 });
    await imageModelExample.click();

    console.log('Waiting for data to load...');
    await window.waitForTimeout(5000);

    console.log('Clicking "Aprender a reconocer imágenes" (Learn to recognize images)...');
    // Click on "Aprender a reconocer imágenes" button
    const learnButton = editorFrame.locator('text=/Aprender a reconocer imágenes|Learn to recognize images/i');
    await learnButton.waitFor({ state: 'visible', timeout: 20000 });
    await learnButton.click();

    console.log('Waiting for model to be created (snackbar "Ya aprendí")...');
    // Wait for the snackbar notification "Ya aprendí" (Already learned) to appear
    const learnedSnackbar = editorFrame.locator('text=/Ya aprendí|I already learned/i');
    await learnedSnackbar.waitFor({ state: 'visible', timeout: 120000 });
    console.log('Model created successfully!');

    console.log('Clicking camera button (photo_camera)...');
    // Click on the camera button to open webcam for testing
    const cameraButton = editorFrame.locator('mat-icon:has-text("photo_camera")').first();
    await cameraButton.waitFor({ state: 'visible', timeout: 10000 });
    await cameraButton.click();

    console.log('Waiting for camera to be ready...');
    // Wait for the webcam component to appear and camera to initialize
    await window.waitForTimeout(5000);

    console.log('Clicking add photo button (add_photo_alternate)...');
    // Click on the add photo button inside app-ml-test-image-model > app-ml-web-cam component to capture image
    const addPhotoButton = editorFrame.locator('app-ml-test-image-model app-ml-web-cam mat-icon:has-text("add_photo_alternate")');
    await addPhotoButton.waitFor({ state: 'visible', timeout: 15000 });
    await addPhotoButton.click();

    console.log('Waiting for classification result...');
    await window.waitForTimeout(3000);

    // Verify that both classes "azul" and "amarillo" exist in the results
    const azulClass = editorFrame.locator('li').filter({ hasText: /azul.*\d+.*%/i });
    const amarilloClass = editorFrame.locator('li').filter({ hasText: /amarillo.*\d+.*%/i });

    await azulClass.waitFor({ state: 'visible', timeout: 10000 });
    await amarilloClass.waitFor({ state: 'visible', timeout: 10000 });

    console.log('Both classes "azul" and "amarillo" found in classification results');

    console.log('Clicking "Ir a EchidnaBlocks" (Go to EchidnaBlocks)...');
    // Click on "Ir a EchidnaBlocks" button to go to Scratch
    const goToScratchButton = window.locator('text=/Ir a EchidnaBlocks|Go to EchidnaBlocks/i');
    await goToScratchButton.waitFor({ state: 'visible', timeout: 10000 });
    await goToScratchButton.click();

    console.log('Waiting for Scratch iframe to become visible...');
    const scratchIframe = await window.waitForSelector('#iEchidnaBlocks', { timeout: 30000 });
    await window.waitForTimeout(5000);

    const scratchFrame = await scratchIframe.contentFrame();
    if (!scratchFrame) throw new Error('Scratch iframe content frame not found');

    console.log('Loading "LML 6-3 Modelo_Imagen" example in Scratch...');
    // Open File menu in Scratch
    const scratchFileMenu = scratchFrame.locator('text=/File|Archivo/');
    await scratchFileMenu.waitFor({ state: 'visible', timeout: 20000 });
    await scratchFileMenu.click();

    // Click on Examples
    const scratchExamplesItem = scratchFrame.locator('text=/Examples|Ejemplos/');
    await scratchExamplesItem.waitFor({ state: 'visible', timeout: 10000 });
    await scratchExamplesItem.click();

    // Select the image model example
    const scratchImageExample = scratchFrame.locator('text=/LML 6-3.*[Mm]odelo.*[Ii]magen|LML 6-3.*[Ii]mage.*[Mm]odel/i');
    await scratchImageExample.waitFor({ state: 'visible', timeout: 20000 });
    await scratchImageExample.click();

    console.log('Example loaded. Waiting for load sequence...');
    await window.waitForTimeout(5000);

    console.log('Clicking green flag...');
    // Click green flag to start the program
    const greenFlag = scratchFrame.locator('img[title="Go"], img[title="Ir"], img[class*="green-flag"], img[src*="green-flag"]').first();
    await greenFlag.waitFor({ state: 'visible', timeout: 15000 });
    await greenFlag.click();

    console.log('Pressing space key...');
    await window.waitForTimeout(2000);
    await window.keyboard.press('Space');

    console.log('Waiting for program execution...');
    await window.waitForTimeout(3000);

    console.log('Stopping execution...');
    const stopButton = scratchFrame.locator('img[title="Stop"], img[title="Parar"], img[class*="stop-all"], img[src*="stop-all"]').first();
    await stopButton.waitFor({ state: 'visible', timeout: 15000 });
    await stopButton.click();

    console.log('Clicking exit button...');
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
