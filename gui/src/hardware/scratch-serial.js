/* Loaded inside the Scratch iframe by the web build. */
(() => {
    const listeners = new Map();
    let port;

    window.addEventListener('message', event => {
        if (event.source !== window.parent || event.origin !== location.origin ||
            event.data?.type !== 'echidnaml:hardware-port' || event.ports.length !== 1) return;
        port?.close();
        port = event.ports[0];
        port.onmessage = ({ data }) => {
            for (const listener of listeners.get(data.event) ?? []) listener(data.value);
        };
        port.postMessage({ event: 'echidnaml:ready' });
    });

    window.echidnaHardware = {
        on(event, handler) {
            if (!listeners.has(event)) listeners.set(event, []);
            listeners.get(event).push(handler);
        },
        emit(event, value) {
            port?.postMessage({ event, value });
        },
        refreshBlocks(runtime) {
            runtime.echidnaRefreshBlocks?.();
        }
    };
})();
