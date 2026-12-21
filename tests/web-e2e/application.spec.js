const { readdir } = require('node:fs/promises');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { runNumericalFlow } = require('../e2e/numerical-flow');
const { waitForScratchReady, waitForEditorReady } = require('../e2e/test-utils');

test('trains and tests a LearningML model locally when installed under a subdirectory', async ({ page, baseURL }) => {
    const external = [];
    page.on('request', request => {
        if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(baseURL).origin) {
            external.push(request.url());
        }
    });
    await page.goto('./');
    await runNumericalFlow(page);
    expect(external).toEqual([]);
});

test('loads a legacy Echidna SB3 and routes Scratch commands without reloading on board connection', async ({ page }) => {
    await page.addInitScript(() => {
        if (window !== window.top) return;
        const serial = new EventTarget();
        let receive;
        window.serialWrites = [];
        const port = {
            async open() {
                this.readable = new ReadableStream({ start: controller => { receive = controller; } });
                this.writable = new WritableStream({
                    write(data) {
                        window.serialWrites.push([...data]);
                        if (data[0] === 0xF9) receive.enqueue(Uint8Array.of(0xF9, 2, 5));
                        // Respond with a different chip identifier to exercise the analog build.
                        if (data[1] === 0x76) receive.enqueue(Uint8Array.of(0xF0, 0x77, 0x18, 0, 0x0F, 0, 0, 0, 0xF7));
                    }
                });
            },
            async close() {}
        };
        serial.requestPort = async () => port;
        window.unplugBoard = () => {
            const event = new Event('disconnect');
            Object.defineProperty(event, 'target', { value: port });
            serial.dispatchEvent(event);
        };
        Object.defineProperty(navigator, 'serial', { value: serial });
    });
    await page.goto('./?locale=en');
    const scratch = await waitForScratchReady(page);
    await scratch.locator('text=/^File$/').first().click();
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        scratch.locator('text=/Load from your computer|Load from computer/i').first().click()
    ]);
    await chooser.setFiles(path.resolve('sb3Tests/EchidnaTestOUT.sb3'));
    await expect.poll(() => scratch.locator('input').evaluateAll(inputs => inputs.some(input => input.value === 'EchidnaTestOUT'))).toBe(true);
    await scratch.evaluate(() => { window.sb3Session = true; });
    await page.getByRole('button', { name: 'Select a port' }).click();
    await expect.poll(() => page.evaluate(() => document.querySelector('echidnaml-gui').board.status)).toBe('connected');
    expect(await scratch.evaluate(() => window.sb3Session)).toBe(true);
    const stage = scratch.locator('[class*="stage_stage_"] canvas').first();
    const bounds = await stage.boundingBox();
    // The sample's LED sprite is at (-157, 117) on the 480 × 360 Scratch stage.
    await stage.click({ position: { x: bounds.width * 83 / 480, y: bounds.height * 63 / 360 } });
    await expect.poll(() => page.evaluate(() => window.serialWrites)).toContainEqual([0x91, 32, 0]);

    await page.evaluate(() => window.unplugBoard());
    const status = page.locator('echidnaml-status #labelConexion');
    await expect(status).toHaveClass(/is-danger/);
    await expect(status).toHaveText('disconnected');
    const warning = page.locator('echidnaml-modal-message[name="echidnaHasBeenDisconnected"] .modal');
    await expect(warning).toHaveClass(/is-active/);
    await warning.getByRole('button', { name: 'close' }).click();
    await page.getByRole('button', { name: 'Select a port' }).click();
    // Reconnecting waits for the bootloader before querying Firmata.
    await expect(status).toHaveClass(/is-success/, { timeout: 15000 });
    expect(await scratch.evaluate(() => window.sb3Session)).toBe(true);
});

test('keeps the Scratch libraries and opens only the Echidna tutorials', async ({ page }) => {
    const missing = [];
    page.on('response', response => {
        if (response.status() >= 400) missing.push(response.url());
    });
    await page.goto('./scratch/?locale=en&tutorial=all');
    const library = page.locator('[class*="library_library-scroll-grid"]');
    const close = page.locator('[class*="modal_header-item-close"] [role="button"], [class*="modal_header-item-close"] button').first();
    const openLibrary = async name => {
        await page.getByRole('button', { name, exact: true }).first().click();
        await expect(library).toBeVisible();
        await expect.poll(() => library.locator('img').count()).toBeGreaterThan(10);
        const broken = await library.locator('img').evaluateAll(images => Promise.all(
            images.map(image => image.decode().then(() => null, () => image.src))
        ));
        expect(broken.filter(Boolean), name).toEqual([]);
        await close.click();
        await expect(library).toBeHidden();
    };
    await expect(page.getByRole('button', { name: 'Choose a Sprite', exact: true }).first()).toBeVisible({ timeout: 60000 });
    await expect(library).toBeHidden();
    await openLibrary('Choose a Sprite');
    await openLibrary('Choose a Backdrop');
    await page.getByRole('tab', { name: 'Costumes' }).click();
    await openLibrary('Choose a Costume');
    await page.getByRole('tab', { name: 'Sounds' }).click();
    await openLibrary('Choose a Sound');

    await page.locator('[class*="menu-bar_help-icon"]').first().click();
    const tutorial = page.frameLocator('iframe[src="static/tuto_comp_blocks/index.html"]');
    await expect(tutorial.locator('body')).toContainText('Echidna');
    expect(missing).toEqual([]);
});

test('loads every image in the Scratch tutorial', async ({ page }) => {
    const missing = [];
    page.on('response', response => {
        if (response.status() >= 400) missing.push(response.url());
    });
    const directory = 'dist/web/scratch/static/tuto_comp_blocks/html';
    let images = 0;
    for (const name of await readdir(directory)) {
        await page.goto(`./scratch/static/tuto_comp_blocks/html/${name}`);
        const loaded = await page.locator('img').evaluateAll(elements => Promise.all(
            elements.map(image => {
                image.loading = 'eager';
                return image.decode().then(() => true, () => image.src);
            })
        ));
        expect(loaded.filter(result => result !== true), name).toEqual([]);
        images += loaded.length;
    }
    expect(images).toBeGreaterThan(0);
    expect(missing).toEqual([]);
});

test('opens both editors offline after the service worker caches the distribution', async ({ page, context }) => {
    await page.goto('./?locale=es');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    const devtools = await context.newCDPSession(page);
    const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors');
    // Playwright's isolated browser context is incognito.
    expect(installabilityErrors.filter(error => error.errorId !== 'in-incognito')).toEqual([]);
    const manifest = await devtools.send('Page.getAppManifest');
    expect(manifest.errors).toEqual([]);
    expect(JSON.parse(manifest.data)).toMatchObject({ start_url: './', scope: './', display: 'standalone' });
    await devtools.detach();
    await context.setOffline(true);
    await page.goto('./', { waitUntil: 'domcontentloaded' });
    await waitForScratchReady(page);
    await page.goto('./?app=learningml&locale=es', { waitUntil: 'domcontentloaded' });
    await waitForEditorReady(page);
    await page.goto('./scratch/static/tuto_comp_blocks/html/joystick-pintamos.html');
    expect(await page.locator('img[src*="/help/"]').first().evaluate(image => image.decode().then(() => image.naturalWidth))).toBeGreaterThan(0);
});

test('loads the bundled MobileNet weights and classifies a local image', async ({ page }) => {
    test.setTimeout(180000);
    const modelRequests = [];
    page.on('response', response => {
        const url = new URL(response.url());
        if (url.pathname.includes('/web/editor/assets/models/') &&
            url.pathname.endsWith('/model.json') && url.searchParams.has('tfjs-format') && response.ok()) {
            modelRequests.push(url.pathname);
        }
    });
    await page.goto('./?app=learningml&locale=es');
    const editor = await waitForEditorReady(page);
    await editor.locator('text=/Archivo|File/').first().click();
    await editor.locator('text=/Ejemplos|Examples/').first().click();
    await editor.locator('text=/LML-Modelo_imagen/i').first().click();
    await editor.locator('text=/Aprender a reconocer imágenes/i').first().click();
    await expect(editor.locator('text=/Ya aprendí/i').first()).toBeVisible({ timeout: 120000 });
    expect(modelRequests).toHaveLength(1);
    await editor.locator('app-ml-test-image-model input[type=file]').setInputFiles(
        path.resolve('gui/public/images/Icono_Echidna_ML.png')
    );
    await expect(editor.locator('app-ml-test-image-model li').first()).toContainText('%', { timeout: 20000 });
});
