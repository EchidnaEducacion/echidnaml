const staticServer = require('node-static');
const http = require('http');
const file = new staticServer.Server(`${__dirname}/../lml-services`)

function startWebServer(port) {
    return http.createServer(function (request, response) {
        request.addListener('end', function () {
            file.serve(request, response)
        }).resume()
    }).listen(port)
}

exports.startWebServer = { startWebServer }
