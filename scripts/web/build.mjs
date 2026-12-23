import { createHash } from 'node:crypto';
import { cp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = join(root, 'dist/web');
const scratch = join(output, 'scratch');
const editor = join(output, 'editor');
const csp = '<meta http-equiv="Content-Security-Policy" content="connect-src \'self\' blob: data:; script-src \'self\' \'unsafe-inline\' \'unsafe-eval\' blob:; img-src \'self\' blob: data:; media-src \'self\' blob: data:; font-src \'self\' data:; form-action \'none\'">';

// Images shipped with the editor that its bundle never loads.
const unusedEditorImages = [
    'Genio_cara.png',
    'Genio_pose_1.png',
    'Genio_pose_2.png',
    'Genio_pose_3.png',
    'Genio_pose_4.png',
    'classify-block.png',
    'confidence-block.png',
    'loading-76.gif',
    'loading-92.gif',
    'modern-times-2.gif',
    'scratch_icon.png',
    'training.gif'
];

function replaceOne(content, target, replacement) {
    const first = content.indexOf(target);
    if (first < 0 || content.indexOf(target, first + target.length) >= 0) {
        throw new Error(`Expected one occurrence of ${JSON.stringify(target)} in the bundled editor`);
    }
    return content.slice(0, first) + replacement + content.slice(first + target.length);
}

async function edit(path, transform) {
    await writeFile(path, transform(await readFile(path, 'utf8')));
}

async function prepareScratch() {
    await cp(join(root, 'gui/src/hardware/scratch-serial.js'), join(scratch, 'scratch-serial.js'));
    await edit(join(scratch, 'index.html'), html => replaceOne(html, '<head>', `<head>${csp}<script src="./scratch-serial.js"></script>`));
    await edit(join(scratch, 'lib.min.js'), bundle => {
        const start = "this._socket = io('http://localhost:' + 12652);";
        const end = '_createClass(Scratch3EchidnaBlocks,';
        const first = bundle.indexOf(start);
        const last = bundle.indexOf(end, first);
        if (first < 0 || last < 0) throw new Error('Echidna extension not found in Scratch bundle');
        let extension = bundle.slice(first, last);
        extension = replaceOne(extension, start, 'this._socket = window.echidnaHardware;');
        extension = replaceOne(extension, "params.get('echidnaboardtype')", "'black-i2c'");
        extension = replaceOne(extension, "if (this.echidnaBoardType == 'black-i2c') {", '{');
        extension = replaceOne(extension, "if (this.echidnaBoardType == 'black') {", '{');
        const socketError = extension.match(/    if \(window\.location\.port != 12653\) \{[\s\S]*?\n    \}\n/);
        if (!socketError) throw new Error('Expected Scratch connection error handler');
        extension = replaceOne(extension, socketError[0], '');
        extension = replaceOne(extension, "this._socket.on('new-board-connected', function () {\n      that.resetSensors();\n      window.location.reload();",
            "this._socket.on('new-board-connected', function (type) {\n      that.resetSensors();\n      that.prevServoPos = {};\n      that.prevServoRun = {};\n      if (that.echidnaBoardType === type) return;\n      that.echidnaBoardType = type;\n      window.echidnaHardware.refreshBlocks(that.runtime);");
        bundle = bundle.slice(0, first) + extension + bundle.slice(last);
        bundle = replaceOne(bundle, "var _require = __webpack_require__(/*! socket.io-client */ \"./node_modules/scratch-vm/node_modules/socket.io-client/build/esm/index.js\"),\n  io = _require.io;", '');

        const manager = '_this.extensionManager = new ExtensionManager(_this.runtime);';
        return replaceOne(bundle, manager,
            `${manager}\n    _this.runtime.echidnaRefreshBlocks = function () { return _this.extensionManager.refreshBlocks(); };`);
    });
}

function bundleModules(bundle) {
    return bundle.split(/^(?=\/\*\*\*\/ ")/m);
}

// The menu opens the Echidna tutorials, so the media of the official Scratch ones is never shown.
async function removeScratchTutorials() {
    const media = /static\/assets\/([0-9a-f]{32}\.\w+)/g;
    const bundlePath = join(scratch, 'lib.min.js');
    const fromBundle = new Set();
    const fromChunks = new Set();
    const otherSources = [];
    for (const file of await filesIn(scratch)) {
        if (!/\.(js|html|css|json)$/.test(file)) continue;
        const content = await readFile(file, 'utf8');
        if (file === bundlePath) {
            for (const module of bundleModules(content)) {
                if (/^\/\*\*\*\/ "\.\/src\/lib\/libraries\/decks\/(steps|thumbnails)\//.test(module)) {
                    for (const [, name] of module.matchAll(media)) fromBundle.add(name);
                } else {
                    otherSources.push(module);
                }
            }
        } else if (/-steps\.js$/.test(file)) {
            for (const [, name] of content.matchAll(media)) fromChunks.add(name);
        } else {
            otherSources.push(content);
        }
    }
    if (!fromBundle.size || !fromChunks.size) throw new Error('Scratch tutorial media not found in the bundled editor');
    const tutorialMedia = new Set([...fromBundle, ...fromChunks]);
    for (const source of otherSources) {
        for (const [name] of source.matchAll(/[0-9a-f]{32}\.\w+/g)) {
            if (tutorialMedia.has(name)) throw new Error(`${name} is used outside the Scratch tutorials`);
        }
    }
    for (const name of tutorialMedia) await rm(join(scratch, 'static/assets', name));
    // Ignore ?tutorial= links, which would open tutorials without images.
    await edit(bundlePath, bundle =>
        replaceOne(bundle, "if (typeof tutorialID === 'undefined') return null;", 'return null;'));
}

// The Scratch tutorial and the help are different sites built from the same media.
async function shareTutorialMedia() {
    const tutorial = join(scratch, 'static/tuto_comp_blocks');
    const help = join(output, 'help');
    const shared = new Set();
    for (const file of await filesIn(join(tutorial, 'content/resources'))) {
        const path = relative(tutorial, file).split('\\').join('/');
        const original = await readFile(join(help, path)).catch(error => {
            if (error.code !== 'ENOENT') throw error;
        });
        if (!original?.equals(await readFile(file))) continue;
        shared.add(path);
        await rm(file);
    }
    for (const file of await filesIn(tutorial)) {
        if (!/\.(html|css|js)$/.test(file)) continue;
        const content = await readFile(file, 'utf8');
        if (!content.includes('content/resources/')) continue;
        const toTutorial = relative(dirname(file), tutorial).split('\\').join('/');
        const toHelp = relative(dirname(file), help).split('\\').join('/');
        const prefix = toTutorial ? `${toTutorial}/` : '';
        await writeFile(file, content.replaceAll(/(["'])([^"']*?)(content\/resources\/[^"'?#]+)/g, (match, quote, base, path) => {
            if (!shared.has(path)) return match;
            if (base !== prefix) throw new Error(`Unexpected tutorial media reference in ${file}: ${match}`);
            return `${quote}${toHelp}/${path}`;
        }));
    }
}

async function removeUnusedEditorImages() {
    const images = join(editor, 'assets/images');
    for (const name of unusedEditorImages) await rm(join(images, name), { recursive: true });
    for (const file of await filesIn(editor)) {
        if (!/\.(js|css|html|json)$/.test(file)) continue;
        const content = await readFile(file, 'utf8');
        const name = unusedEditorImages.find(image => content.includes(`images/${image}`));
        if (name) throw new Error(`${name} is used by ${relative(output, file)}; remove it from unusedEditorImages`);
    }
}

async function prepareEditor() {
    await edit(join(editor, 'index.html'), html => {
        html = replaceOne(html, '<base href="/editor/">', `<base href="./">${csp}`);
        const analytics = html.match(/<!-- Matomo -->[\s\S]*?<!-- End Matomo Code -->/);
        if (!analytics) throw new Error('Expected LearningML analytics section');
        return replaceOne(html, analytics[0], '');
    });
    const fontCss = join(editor, 'assets/fonts/material_icons.css');
    await edit(fontCss, css => css.replace('url(/assets/fonts/', 'url(./'));
    const files = await readdir(editor);
    const main = files.find(file => /^main\..*\.js$/.test(file));
    await edit(join(editor, main), js => {
        js = replaceOne(js, 'relativeLinkResolution:"legacy"', 'relativeLinkResolution:"legacy",useHash:true');
        return js.replaceAll(/(?<!\+)"\/assets\//g, '"./assets/').replaceAll('.easyml.url+"/model/', '.easyml.url+"#/model/');
    });
    for (const file of files.filter(file => file.endsWith('.css'))) {
        await edit(join(editor, file), css => css.replaceAll('/editor/assets/', './assets/'));
    }
    const configPath = join(editor, 'assets/config/config.prod.json');
    await edit(configPath, config => JSON.stringify({
        ...JSON.parse(config),
        api: { url_base: 'data:,', path: '' },
        scratch: { url: '../scratch/' },
        easyml: { url: '.' },
        urlMobilenetModels: '.'
    }, null, 2));
}

async function filesIn(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const files = await Promise.all(entries.map(entry => {
        const path = join(directory, entry.name);
        return entry.isDirectory() ? filesIn(path) : path;
    }));
    return files.flat();
}

// Files stored on the first visit. Everything else is stored when it is used.
const startupPatterns = [
    /^[^/]+$/,
    /^(assets|images|js|styles)\//,
    /^editor\/[^/]+\.(css|html|ico|js)$/,
    /^editor\/assets\/(config|fonts|i18n)\//,
    /^scratch\/(index\.html|lib\.min\.js|scratch-serial\.js|extension-worker\.js)$/,
    /^scratch\/chunks\/gui\.js$/,
    /^scratch\/static\/blocks-media\//
];

async function startupAssets(assets) {
    const startup = new Set();
    for (const pattern of startupPatterns) {
        const matches = assets.filter(asset => pattern.test(asset));
        if (!matches.length) throw new Error(`No startup files match ${pattern}`);
        for (const asset of matches) startup.add(asset);
    }
    // Icons of the Scratch interface share a folder with its media libraries.
    const icons = new Set();
    for (const module of bundleModules(await readFile(join(scratch, 'lib.min.js'), 'utf8'))) {
        if (!module.startsWith('/***/ "./src/components/')) continue;
        for (const [path] of module.matchAll(/static\/assets\/[0-9a-f]{32}\.\w+/g)) icons.add(`scratch/${path}`);
    }
    if (!icons.size) throw new Error('Scratch interface icons not found in the bundled editor');
    for (const icon of icons) {
        // The logo of an optional theme takes 2 MB.
        if ((await stat(join(output, icon))).size < 100_000) startup.add(icon);
    }
    return [...startup].sort();
}

async function preparePwa() {
    await cp(join(root, 'images/echidna_512_512.png'), join(output, 'echidna.png'));
    await cp(join(dirname(fileURLToPath(import.meta.url)), 'manifest.webmanifest'), join(output, 'manifest.webmanifest'));
    await cp(new URL('./favicon.png', import.meta.url), join(output, 'favicon.png'));
    await cp(new URL('./icons.css', import.meta.url), join(output, 'styles/icons.css'));
    await edit(join(output, 'styles/lmlstyles.css'), css =>
        replaceOne(css, '@import url(https://kit.fontawesome.com/bdd65911f1.js);', ''));
    await edit(join(output, 'index.html'), html => {
        html = replaceOne(html, '<script src="./js/fontawesome.js" crossorigin="anonymous"></script>',
            '<link rel="stylesheet" href="./styles/icons.css">');
        return replaceOne(html, '<head>', `<head>
      <meta name="theme-color" content="#354650">
      <link rel="manifest" href="./manifest.webmanifest">
      <link rel="icon" type="image/png" sizes="48x48" href="./favicon.png">
      <script>
        if ('serviceWorker' in navigator) {
          window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(console.error));
        }
      </script>`);
    });
    const worker = await readFile(new URL('./sw.js', import.meta.url), 'utf8');
    const assets = (await filesIn(output)).map(file => relative(output, file).split('\\').join('/')).sort();
    const hashes = {};
    for (const asset of assets) {
        hashes[asset] = createHash('sha256').update(await readFile(join(output, asset))).digest('hex').slice(0, 20);
    }
    const startup = await startupAssets(assets);
    await writeFile(join(output, 'sw.js'), `const ASSETS = ${JSON.stringify(hashes)};\nconst STARTUP = ${JSON.stringify(startup)};\n${worker}`);
}

const include = path => !/\.(map|bak|hex)$/.test(path) && !path.endsWith('config.dev.json');
await cp(join(root, 'lml-services/scratch'), scratch, { recursive: true, filter: include });
await cp(join(root, 'lml-services/editor'), editor, { recursive: true, filter: include });
await prepareScratch();
await removeScratchTutorials();
await shareTutorialMedia();
await prepareEditor();
await removeUnusedEditorImages();
await preparePwa();
console.log('EchidnaML Web: dist/web');
