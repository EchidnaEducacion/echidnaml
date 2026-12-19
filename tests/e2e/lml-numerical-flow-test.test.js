const { test } = require('@playwright/test');
const {
    launchApp,
    ensureSpanishLocale,
    setupDialogMocks,
    closeApplication
} = require('./test-utils');
const { runNumericalFlow } = require('./numerical-flow');

test('should create a numerical model in LearningML and test it in Scratch', async () => {
    test.setTimeout(300000);

    const { electronApp, mainWindow } = await launchApp();

    try {
        await setupDialogMocks(electronApp, mainWindow);
        await ensureSpanishLocale(mainWindow);
        await runNumericalFlow(mainWindow);
    } finally {
        await closeApplication(electronApp, mainWindow);
    }
});
