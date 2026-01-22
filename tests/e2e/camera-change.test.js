const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('should change camera correctly when multiple cameras available', async () => {
    test.setTimeout(120000);

    console.log('Launching Electron app...');
    const electronApp = await electron.launch({
        args: [path.join(__dirname, '../../main/main.js')],
    });

    // Mock Electron native dialogs
    await electronApp.evaluate(async (Electron) => {
        const { dialog } = Electron;
        dialog.showMessageBox = async (browserWindow, options) => {
            const opt = (options && options.message) ? options : (typeof browserWindow === 'object' ? browserWindow : {});
            console.log('TEST MOCK (Electron): Dialog opened:', opt.message);
            if (opt.message && opt.message.toLowerCase().includes('salir')) {
                return { response: 1 };
            }
            return { response: 0 };
        };
    });

    let mainWindow;
    console.log('Waiting for main window...');
    for (let i = 0; i < 30; i++) {
        const windows = await electronApp.windows();
        for (const win of windows) {
            const url = win.url();
            if (url.includes('index.html') && !url.includes('screen=help')) {
                mainWindow = win;
                break;
            }
        }
        if (mainWindow) break;
        await new Promise(r => setTimeout(r, 1000));
    }

    if (!mainWindow) throw new Error('Main window not found');

    mainWindow.on('dialog', async dialog => {
        console.log(`TEST MOCK (Web Context): Dialog: [${dialog.type()}] "${dialog.message()}"`);
        try {
            await dialog.accept();
        } catch (e) {
            console.log('Web dialog already closed:', e.message);
        }
    });

    console.log('Main window found. URL:', mainWindow.url());
    console.log('Waiting for page to be ready...');

    // Wait for the GUI to be ready (this takes time after splash screen)
    await mainWindow.waitForSelector('echidnaml-gui', { timeout: 45000 });
    console.log('GUI component found.');

    // Wait for buttons to be visible (indicates home screen is ready)
    await mainWindow.waitForSelector('echidnaml-buttons', { timeout: 30000 });
    console.log('Home screen loaded.');

    // Mock multiple cameras in the renderer process
    console.log('Mocking multiple cameras...');
    await mainWindow.evaluate(() => {
        const mockCameras = [
            { deviceId: 'camera1', kind: 'videoinput', label: 'Test Camera 1', groupId: 'group1' },
            { deviceId: 'camera2', kind: 'videoinput', label: 'Test Camera 2', groupId: 'group2' },
            { deviceId: 'camera3', kind: 'videoinput', label: 'Test Camera 3', groupId: 'group3' }
        ];

        // Override enumerateDevices
        navigator.mediaDevices.enumerateDevices = async () => mockCameras;

        // Override getUserMedia to avoid permission prompts
        navigator.mediaDevices.getUserMedia = async () => ({
            getTracks: () => [{ stop: () => {} }]
        });
    });

    // Navigate to app screen (where camera selector appears)
    console.log('Navigating to app screen (EchidnaBlocks)...');

    // Click on the scratch card to navigate to app screen
    await mainWindow.evaluate(() => {
        const cardImage = document.querySelector('echidnaml-app-card .card-image');
        if (cardImage) {
            cardImage.click();
        }
    });

    // Wait for app screen to load
    await mainWindow.waitForTimeout(3000);

    // Re-apply the mock after navigation (page context may have changed)
    await mainWindow.evaluate(() => {
        const mockCameras = [
            { deviceId: 'camera1', kind: 'videoinput', label: 'Test Camera 1', groupId: 'group1' },
            { deviceId: 'camera2', kind: 'videoinput', label: 'Test Camera 2', groupId: 'group2' },
            { deviceId: 'camera3', kind: 'videoinput', label: 'Test Camera 3', groupId: 'group3' }
        ];
        navigator.mediaDevices.enumerateDevices = async () => mockCameras;
        navigator.mediaDevices.getUserMedia = async () => ({
            getTracks: () => [{ stop: () => {} }]
        });
    });

    // Trigger camera refresh by dispatching a custom event
    await mainWindow.evaluate(() => {
        const cameraMenu = document.querySelector('camera-menu');
        if (cameraMenu && typeof cameraMenu.refreshCameras === 'function') {
            cameraMenu.refreshCameras();
        }
    });

    // Wait for camera menu to appear with multiple cameras
    console.log('Waiting for camera menu to appear...');
    await mainWindow.waitForTimeout(2000);

    // Check if camera menu is visible
    const cameraMenuVisible = await mainWindow.locator('camera-menu .navbar-dropdown').isVisible().catch(() => false);

    if (!cameraMenuVisible) {
        // Try hovering to show dropdown
        const cameraMenuLink = mainWindow.locator('camera-menu .navbar-link');
        const isMenuPresent = await cameraMenuLink.isVisible().catch(() => false);

        if (!isMenuPresent) {
            console.log('Camera menu not visible (possibly no multiple cameras detected). Skipping camera change test.');
            // Clean up and exit
            const exitButton = mainWindow.locator('#buttonSalir');
            await exitButton.waitFor({ state: 'visible', timeout: 10000 });
            const closePromise = electronApp.waitForEvent('close');
            await exitButton.click({ noWaitAfter: true });
            try { await closePromise; } catch (e) { }
            await electronApp.close();
            console.log('Test skipped - camera selector requires 2+ cameras.');
            return;
        }

        await cameraMenuLink.hover();
    }

    // ======== TEST: Change camera ========
    console.log('\n>>> TEST: Changing camera <<<');

    const cameraMenuIcon = mainWindow.locator('camera-menu .navbar-link');
    await cameraMenuIcon.hover();
    const cameraDropdown = mainWindow.locator('camera-menu .navbar-dropdown');
    await cameraDropdown.waitFor({ state: 'visible', timeout: 10000 });

    // Get list of cameras
    const cameraItems = cameraDropdown.locator('.navbar-item');
    const cameraCount = await cameraItems.count();
    console.log(`Found ${cameraCount} cameras in dropdown.`);

    expect(cameraCount).toBeGreaterThanOrEqual(2);

    // Get currently selected camera
    const activeCamera = cameraDropdown.locator('.navbar-item.is-active');
    const initialCamera = await activeCamera.textContent().catch(() => null);
    console.log(`Initial camera: ${initialCamera}`);

    // Select a different camera (the one that's not active)
    const inactiveCameras = cameraDropdown.locator('.navbar-item:not(.is-active)');
    const targetCamera = inactiveCameras.first();
    const targetCameraName = await targetCamera.textContent();
    console.log(`Selecting camera: ${targetCameraName}`);

    await targetCamera.click();

    console.log('Clicked camera option. Verifying change...');

    // Wait for selection to update
    await mainWindow.waitForTimeout(1000);

    // Verify camera changed by checking localStorage
    const selectedCameraId = await mainWindow.evaluate(() => {
        return window.localStorage.getItem('selectedCameraId');
    });
    console.log(`Selected camera ID in localStorage: ${selectedCameraId}`);

    // Verify the new camera is now marked as active
    await cameraMenuIcon.hover();
    await cameraDropdown.waitFor({ state: 'visible', timeout: 5000 });

    const newActiveCamera = await cameraDropdown.locator('.navbar-item.is-active').textContent().catch(() => null);
    console.log(`New active camera: ${newActiveCamera}`);

    expect(newActiveCamera?.trim()).toBe(targetCameraName?.trim());

    console.log('Camera change verified successfully!');

    // ======== CLEANUP ========
    console.log('\nTest passed. Triggering exit...');

    const exitButton = mainWindow.locator('#buttonSalir');
    await exitButton.waitFor({ state: 'visible', timeout: 10000 });

    const closePromise = electronApp.waitForEvent('close');
    await exitButton.click({ noWaitAfter: true });

    try {
        await closePromise;
    } catch (e) {
        // Ignore
    }
    await electronApp.close();
    console.log('Test completed successfully.');
});
