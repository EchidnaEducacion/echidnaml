const { ipcRenderer } = require('electron');

const page = "home";

/**
 * Por qué es necesario el parámetro scratchHasBeenOpened.
 * 
 * Resulta que cuando se abre primero la pantalla de LML, al pasar a la de Scratch conmutando 
 * la visibilidad de los iframes, los bloques de Scratch no se pintan bien. Sin embargo, cuando
 * se abre primero la pantalla de Scratch, esto no pasa; los bloques se pintan bien y al conmutar 
 * de una pantalla a otra se siguen viendo bien.
 * 
 * La conclusión es que es necesario que Scratch se pinte a partir de la llamada a loadFile
 * en el fichero main.js_
 *
 *           homeWindow.loadFile(path.join(__dirname, '../renderer/app.html'))
 * 
 * Así que el truco que he encontrado es el siguiente:
 * 
 * Se establece el parámetro scratchHasBeenOpened a false. Y cuando es pintado por loadFile,
 * se coloca a true. Esto ocurre en las lineas 27 y 28 de este fichero y en las lineas 7 y 8
 * de rendererApp.js. 
 * 
 * Cuando scratchHasBeenOpened es true, ya se puede conmutar sin problemas entre las pantallas LML y
 * Scratch, pues Scratch ya ha sido pintado por loadFile.
 * 
 * Es una solución algo tricky-cutre, pero por lo pronto no se me ocurre otra.
 */
window.localStorage.setItem("scratchHasBeenOpened", false);

document.getElementById('buttonScratch').addEventListener('click', () => {
    window.localStorage.setItem("scratchHasBeenOpened", true);
    ipcRenderer.send('open-scratch-window', echidnalinkOn);
});

document.getElementById('buttonLML').addEventListener('click', () => {
    document.getElementById('buttonScratch').disabled = true;
    ipcRenderer.send('open-lml-window', echidnalinkOn);
});
