import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        globals: true,
        environment: 'node',
        include: ['tests/**/*.test.js'],
        exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html'],
            include: ['main/**/*.js', 'gui/src/**/*.js'],
            exclude: [
                'main/electron-bridge.js',
                'tests/**',
                'gui/dist/**',
                'node_modules/**',
                'lml-services/**'
            ]
        }
    },
});
