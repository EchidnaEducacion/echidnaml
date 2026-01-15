const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests/e2e',
    timeout: 60000,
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
