import { describe, it, expect } from 'vitest';
const { state, constants } = require('../../main/state');

describe('Global State', () => {
    it('should have correct initial values', () => {
        expect(state.webServerRunning).toBe(false);
        expect(state.activePort).toBe('');
        expect(state.board).toBeNull();
        expect(state.mainWindow).toBeNull();
        expect(state.zoomFactor).toBe(1.0);
        expect(state.currentLocale).toBe('es');
        expect(state.splashMinTimeElapsed).toBe(false);
    });

    it('should allow modifying state', () => {
        state.activePort = 'COM1';
        expect(state.activePort).toBe('COM1');
        state.activePort = ''; // Reset
    });
});

describe('Constants', () => {
    it('should have correct configuration constants', () => {
        expect(constants.PORT).toBe(12653);
        expect(constants.PORT_SCAN_MS).toBe(3000);
        expect(typeof constants.OPEN_DEV_TOOLS).toBe('boolean');
        expect(typeof constants.IS_MAC).toBe('boolean');
    });
});
