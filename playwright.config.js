const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests/e2e',
    timeout: 180000,
    // Run tests sequentially to avoid port conflicts (web server and socket.io)
    workers: 1,
    fullyParallel: false,
    use: {
        trace: 'on-first-retry',
    },
    // Global setup to clean Electron cache and ensure Spanish locale
    globalSetup: require.resolve('./tests/e2e/global-setup.js'),
    projects: [
        {
            name: 'Electron',
            use: {
                browserName: 'chromium',
            },
        },
    ],
});
