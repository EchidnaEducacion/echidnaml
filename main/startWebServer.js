/**
 * Módulo para servir archivos estáticos.
 */
const serveStatic = require('serve-static');
const finalhandler = require('finalhandler');
const http = require('http');
const path = require('path');
/**
 * Crea un manejador de archivos estáticos que sirve contenido desde el directorio lml-services.
 * serve-static gestiona correctamente las peticiones Range (206), HEAD y condicionales (304).
 */
const serve = serveStatic(path.join(__dirname, '..', 'lml-services'))

/**
 * Inicia un servidor HTTP para servir archivos estáticos en el puerto especificado.
 * @param {number} port - El puerto en el que el servidor escuchará las solicitudes.
 * @returns {http.Server} - La instancia del servidor HTTP.
 */
function startWebServer(port) {
    return http.createServer(function (request, response) {
        serve(request, response, finalhandler(request, response))
    }).listen(port)
}

/**
 * Exporta la función startWebServer para ser utilizada en otros módulos.
 */
exports.startWebServer = { startWebServer }
