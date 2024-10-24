const http = require("http");
const { Server } = require("socket.io");
const os = require('os');
const { SerialPort } = require('serialport');
const { EchidnaBoard } = require('./EchidnaBoard.js');

/**
 * En el caso de windows lista los puertos disponibles y elige el mayor.
 * En otro caso devuelve null, para que johnny five se encargue de elegirlo
 * @returns Promise(string | null)
 */
function selectSerialPort() {

    return SerialPort.list().then(ports => {
        console.log(ports);
        return ports.find(device => device.manufacturer === '1a86');
    });

}

function startBoard(io) {

    return selectSerialPort().then(port => {

        let board;
        if (port != undefined) {
            console.log(port);
            board = new EchidnaBoard.EchidnaBoard(io, port);
        }

        return board;

    });

}

function startWebSocket() {
    const httpPort = 12652;
    const httpServer = http.createServer();
    const io = new Server(httpServer, {
        cors: {
            origin: true,
            credentials: true
        }
    });

    httpServer.listen(httpPort);
    console.log(`WebSocket Server listening on http://localhost:${httpPort}`);
    
    return io;
}

exports.echidnalink = { startBoard, startWebSocket }
