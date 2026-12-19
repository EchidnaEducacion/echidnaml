export const isWeb = import.meta.env.MODE === 'web';

export function appUrl(app) {
    return isWeb
        ? new URL(`./${app}/`, document.baseURI).href
        : `http://localhost:12653/${app}/`;
}
