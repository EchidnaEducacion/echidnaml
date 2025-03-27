/**
 * Módulo para servir archivos estáticos.
 */
const staticServer = require('node-static');
const http = require('http');
/**
 * Crea un servidor de archivos estáticos que sirve contenido desde el directorio lml-services.
 */
const file = new staticServer.Server(`${__dirname}/../lml-services`)

/**
 * Inicia un servidor HTTP para servir archivos estáticos en el puerto especificado.
 * @param {number} port - El puerto en el que el servidor escuchará las solicitudes.
 * @returns {http.Server} - La instancia del servidor HTTP.
 */
function startWebServer(port) {
    return http.createServer(function (request, response) {
        request.addListener('end', function () {
            file.serve(request, response)
        }).resume()
    }).listen(port)
}

/**
 * Exporta la función startWebServer para ser utilizada en otros módulos.
 */
exports.startWebServer = { startWebServer }
