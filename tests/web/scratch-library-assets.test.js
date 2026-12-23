import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const scratch = join(__dirname, '../../lml-services/scratch');
const modules = readFileSync(join(scratch, 'lib.min.js'), 'utf8').split(/^(?=\/\*\*\*\/ ")/m);

function libraryFiles(name) {
    const module = modules.find(module => module.startsWith(`/***/ "./src/lib/libraries/${name}.json"`));
    return [...new Set([...module.matchAll(/\\"md5ext\\":\\"([0-9a-f]{32}\.\w+)\\"/g)].map(([, file]) => file))];
}

// Scratch falls back to its servers for missing files: offline, and in the web edition, they never load.
describe('Scratch libraries', () => {
    it.each(['backdrops', 'costumes', 'sounds', 'sprites'])('have every %s file in static/assets', name => {
        const files = libraryFiles(name);
        expect(files.length).toBeGreaterThan(0);
        expect(files.filter(file => !existsSync(join(scratch, 'static/assets', file)))).toEqual([]);
    });
});
