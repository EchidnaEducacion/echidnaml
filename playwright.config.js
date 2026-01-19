const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests/e2e',
    timeout: 60000,
    // Run tests sequentially to avoid port conflicts (web server and socket.io)
    workers: 1,
    fullyParallel: false,
    use: {
        trace: 'on-first-retry',
    },
    projects: [
        {
            name: 'Electron',
            use: {
                browserName: 'chromium',
            },
        },
    ],
});
