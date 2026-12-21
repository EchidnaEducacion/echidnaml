const { createHash } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { gzipSync } = require('node:zlib');

const root = path.resolve('dist/web');
const types = { css: 'text/css', html: 'text/html', js: 'text/javascript', json: 'application/json', png: 'image/png', svg: 'image/svg+xml', wav: 'audio/wav' };

/** Serves dist/web, records every request and can publish changed files without rebuilding. */
async function startVersionedServer() {
    const changed = new Map();
    const requests = [];
    const worker = await readFile(path.join(root, 'sw.js'), 'utf8');
    const [assetsLine, startupLine, ...code] = worker.split('\n');
    const assets = JSON.parse(assetsLine.slice('const ASSETS = '.length, -1));
    const startup = JSON.parse(startupLine.slice('const STARTUP = '.length, -1));

    const server = http.createServer(async (request, response) => {
        const file = decodeURIComponent(new URL(request.url, 'http://localhost').pathname).replace(/^\/web\//, '').replace(/(^|\/)$/, '$1index.html');
        requests.push(file);
        try {
            const content = changed.get(file) ?? await readFile(path.join(root, file));
            // Same compression and expiration as GitHub Pages.
            const compress = /\.(css|html|js|json|svg)$/.test(file);
            response.writeHead(200, {
                'Content-Type': types[file.split('.').pop()] ?? 'application/octet-stream',
                'Cache-Control': 'max-age=600',
                ...compress && { 'Content-Encoding': 'gzip' }
            });
            response.end(compress ? gzipSync(content) : content);
        } catch {
            response.writeHead(404).end();
        }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

    return {
        url: `http://127.0.0.1:${server.address().port}/web/`,
        assets,
        startup,
        requests,
        /** Replaces files on the server. Without a new worker it leaves the published version half updated. */
        publish(files, { updateWorker = true } = {}) {
            const next = { ...assets };
            for (const [file, content] of Object.entries(files)) {
                changed.set(file, content);
                next[file] = createHash('sha256').update(content).digest('hex').slice(0, 20);
            }
            if (updateWorker) changed.set('sw.js', [`const ASSETS = ${JSON.stringify(next)};`, startupLine, ...code].join('\n'));
        },
        close() {
            server.closeAllConnections();
            return new Promise(resolve => server.close(resolve));
        }
    };
}

module.exports = { startVersionedServer };
