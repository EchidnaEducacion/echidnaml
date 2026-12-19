const { defineConfig } = require('@playwright/test');

const port = Number(process.env.ECHIDNAML_WEB_TEST_PORT || 4173);
const origin = `http://127.0.0.1:${port}`;
module.exports = defineConfig({
    testDir: './tests/web-e2e',
    timeout: 120000,
    workers: 1,
    outputDir: './test-results-web',
    use: {
        baseURL: `${origin}/web/`,
        launchOptions: { executablePath: process.env.ECHIDNAML_CHROMIUM_PATH },
        trace: 'retain-on-failure'
    },
    webServer: {
        command: `python3 -m http.server ${port} --bind 127.0.0.1 --directory dist`,
        url: `${origin}/web/`,
        stderr: 'ignore'
    }
});
