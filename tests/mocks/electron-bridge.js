const EventEmitter = require('events');
const vi = {
    fn: (impl) => {
        const fn = function (...args) {
            fn.calls.push(args);
            if (impl) return impl(...args);
        };
        fn.calls = [];
        fn.mockResolvedValue = (val) => { fn.impl = () => Promise.resolve(val); return fn; };
        fn.mockReturnValue = (val) => { fn.impl = () => val; return fn; };
        fn.mockImplementation = (f) => { fn.impl = f; return fn; };
        fn.mockClear = () => { fn.calls = []; };
        return fn;
    }
};

// Since we cannot use vi directly easily here without vitest environment, we'll just use simple mocks
const mockIpcMain = new EventEmitter();
const mockBrowserWindow = {
    fromWebContents: () => ({})
};

module.exports = {
    ipcMain: mockIpcMain,
    BrowserWindow: mockBrowserWindow,
    Notification: function () { return { show: () => { } }; },
    screen: { getPrimaryDisplay: () => ({ size: { width: 1920, height: 1080 } }) },
    systemPreferences: { askForMediaAccess: () => Promise.resolve(true) },
    app: { quit: () => { } }
};
