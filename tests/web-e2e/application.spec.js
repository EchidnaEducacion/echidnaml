const { readFile, readdir } = require('node:fs/promises');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { runNumericalFlow } = require('../e2e/numerical-flow');
const { startVersionedServer } = require('./versioned-server');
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

test('installs Firmata on a board without it and connects to the board', async ({ page }) => {
    const source = await readFile(path.resolve('tests/web/fake-bootloader.js'), 'utf8');
    await page.addInitScript(`if (window === window.top) {
        ${source.replace('export function', 'function')}
        window.board = boardWithBootloader({ dieAtPage: 20 });
        const serial = new EventTarget();
        serial.requestPort = async () => window.board.port;
        Object.defineProperty(navigator, 'serial', { value: serial });
    }`);
    await page.goto('./?locale=en');
    await waitForScratchReady(page);
    await page.getByRole('button', { name: 'Select a port' }).click();

    const dialog = page.locator('#firmataUpload');
    const status = page.locator('echidnaml-status #labelConexion');
    await expect(dialog).toContainText('will be erased', { timeout: 20000 });
    await expect(status).toHaveText('no Firmata');
    expect(await page.evaluate(() => window.board.writtenPages.length)).toBe(0);

    await dialog.getByRole('button', { name: 'Install Firmata' }).click();
    await expect(dialog.getByRole('progressbar')).toBeVisible();
    await expect(dialog.getByRole('button')).toHaveCount(0);
    await expect(dialog).toContainText('could not be installed');

    await page.evaluate(() => { window.board.dieAtPage = undefined; });
    await dialog.getByRole('button', { name: 'Try again' }).click();
    await expect(status).toHaveClass(/is-success/, { timeout: 20000 });
    await expect(status).toHaveText('black-i2c connected');
    await expect(dialog).not.toHaveClass(/is-active/);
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

test('is installable', async ({ page, context }) => {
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
});

test.describe('content on demand', () => {
    let server;
    test.beforeEach(async () => { server = await startVersionedServer(); });
    test.afterEach(() => server.close());

    const storedFiles = page => page.evaluate(async () => {
        const files = {};
        for (const name of (await caches.keys()).filter(name => name.startsWith('echidnaml:'))) {
            for (const { url } of await (await caches.open(name)).keys()) {
                const { pathname, searchParams } = new URL(url);
                files[pathname.replace(/^\/web\//, '')] = searchParams.get('content');
            }
        }
        return files;
    });
    const openControlled = async (page, address = '') => {
        await page.goto(`${server.url}${address}`);
        await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
        await page.waitForFunction(() => navigator.serviceWorker.controller);
    };
    const openSprites = async scratch => {
        await scratch.getByRole('button', { name: 'Choose a Sprite', exact: true }).first().click({ timeout: 60000 });
        const images = scratch.locator('[class*="library_library-scroll-grid"] img');
        await expect.poll(() => images.count()).toBeGreaterThan(10);
        return images;
    };
    const library = /^scratch\/static\/assets\//;

    test('stores only the startup files on the first visit', async ({ page }) => {
        await openControlled(page, '?locale=en');
        await waitForScratchReady(page);
        const stored = Object.keys(await storedFiles(page));
        expect(stored).toEqual(expect.arrayContaining(server.startup));
        const optional = /^(help|doc)\/|^editor\/(examples|assets\/models)\/|^scratch\/static\/(ejemplos|tuto_comp_blocks)\//;
        expect([...stored, ...server.requests].filter(file => optional.test(file))).toEqual([]);
        expect(stored.length).toBeLessThan(server.startup.length + 40);
    });

    test('stores library media when it is used', async ({ page }) => {
        await openControlled(page, '?locale=en');
        await page.goto(`${server.url}scratch/?locale=en`);
        await openSprites(page);
        await expect.poll(async () => Object.keys(await storedFiles(page)).filter(file => library.test(file) && !server.startup.includes(file)).length).toBeGreaterThan(10);
        const used = Object.keys(await storedFiles(page)).filter(file => library.test(file));
        server.requests.length = 0;
        await page.reload();
        await openSprites(page);
        expect(server.requests.filter(file => used.includes(file))).toEqual([]);
    });

    test('opens both editors offline and explains which content is unavailable', async ({ page }) => {
        await openControlled(page, '?locale=en');
        await server.close();
        await page.goto(`${server.url}?locale=en`, { waitUntil: 'domcontentloaded' });
        const scratch = await waitForScratchReady(page);
        const notice = page.locator('echidnaml-modal-message[name="contentUnavailable"] .modal');
        await expect(notice).not.toHaveClass(/is-active/);
        await scratch.getByRole('button', { name: 'Choose a Sprite', exact: true }).first().click();
        await expect(notice).toHaveClass(/is-active/);
        await expect(notice).toContainText('desktop version');
        await notice.getByRole('button', { name: 'close' }).click();
        await scratch.locator('[class*="library_library-scroll-grid"]').evaluate(grid => grid.scrollTo(0, grid.scrollHeight));
        await page.waitForTimeout(1000);
        await expect(notice).not.toHaveClass(/is-active/);

        await page.goto(`${server.url}?app=learningml&locale=es`, { waitUntil: 'domcontentloaded' });
        await waitForEditorReady(page);
        await page.goto(`${server.url}help/index.html`);
        await expect(page.locator('body')).toContainText('necesita conexión a internet');
    });

    test('downloads only the changed files of a new version', async ({ page }) => {
        const helpFile = 'help/theme/content.css';
        const changedFile = 'styles/icons.css';
        expect(server.assets).toHaveProperty([helpFile]);
        await openControlled(page, '?locale=en');
        const previous = (await storedFiles(page))[changedFile];
        expect(previous).toBe(server.assets[changedFile]);

        // Files of the next version can arrive before its worker. They are served but not stored.
        server.publish({ [helpFile]: '/* next version */' }, { updateWorker: false });
        const body = await page.evaluate(file => fetch(file).then(response => response.text()), helpFile);
        expect(body).toBe('/* next version */');
        expect(await storedFiles(page)).not.toHaveProperty([helpFile]);

        server.publish({ [helpFile]: '/* next version */', [changedFile]: '/* next version */' });
        server.requests.length = 0;
        await page.evaluate(async () => {
            const registration = await navigator.serviceWorker.ready;
            await registration.update();
            while (!registration.waiting) await new Promise(resolve => setTimeout(resolve, 50));
        });
        expect([...new Set(server.requests)].sort()).toEqual([changedFile, 'sw.js'].sort());
        // The open page keeps its own version until every window closes.
        expect(await page.evaluate(file => fetch(file).then(response => response.text()), changedFile)).not.toBe('/* next version */');

        await page.goto('about:blank');
        await openControlled(page, '?locale=en');
        await expect.poll(() => page.evaluate(file => fetch(file).then(response => response.text()), changedFile)).toBe('/* next version */');
        await expect.poll(() => page.evaluate(async previous => {
            for (const name of await caches.keys()) {
                if ((await (await caches.open(name)).keys()).some(({ url }) => url.endsWith(previous))) return true;
            }
            return false;
        }, previous)).toBe(false);
    });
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
