import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const http = require('http');
const { startWebServer } = require('../../main/startWebServer');

// Archivo real servido desde lml-services (sonido de Scratch)
const FILE = '/scratch/static/assets/8366ee963cc57ad24a8a35a26f722c2b.wav';

/**
 * Hace una petición al servidor y devuelve código, cabeceras y cuerpo.
 */
function request(port, path, { method = 'GET', headers = {} } = {}) {
    return new Promise((resolve, reject) => {
        const req = http.request({ port, path, method, headers }, (res) => {
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => resolve({
                status: res.statusCode,
                headers: res.headers,
                body: Buffer.concat(chunks),
            }));
        });
        req.on('error', reject);
        req.end();
    });
}

describe('startWebServer', () => {
    let server;
    let port;
    const uncaught = [];
    const onUncaught = (err) => uncaught.push(err);

    beforeAll(async () => {
        process.on('uncaughtException', onUncaught);
        server = startWebServer.startWebServer(0);
        await new Promise((resolve) => server.on('listening', resolve));
        port = server.address().port;
    });

    afterAll(async () => {
        process.off('uncaughtException', onUncaught);
        await new Promise((resolve) => server.close(resolve));
    });

    it('sirve un archivo con GET', async () => {
        const res = await request(port, FILE);
        expect(res.status).toBe(200);
        expect(res.body.length).toBeGreaterThan(10);
    });

    it('responde 206 a peticiones con Range', async () => {
        const res = await request(port, FILE, { headers: { Range: 'bytes=0-9' } });
        expect(res.status).toBe(206);
        expect(res.body.length).toBe(10);
    });

    it('responde a HEAD sin cuerpo', async () => {
        const res = await request(port, FILE, { method: 'HEAD' });
        expect(res.status).toBe(200);
        expect(res.body.length).toBe(0);
    });

    it('responde 304 si el ETag coincide', async () => {
        const first = await request(port, FILE);
        const res = await request(port, FILE, { headers: { 'If-None-Match': first.headers.etag } });
        expect(res.status).toBe(304);
    });

    it('responde 404 a rutas inexistentes', async () => {
        const res = await request(port, '/no-existe.txt');
        expect(res.status).toBe(404);
    });

    it('no provoca excepciones no capturadas', async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(uncaught.map((e) => e.code || e.message)).toEqual([]);
    });
});
