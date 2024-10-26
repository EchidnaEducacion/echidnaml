const http = require("http");
const { Server } = require("socket.io");
const os = require('os');
const { SerialPort } = require('serialport');
const { EchidnaBoard } = require('./EchidnaBoard.js');

/**
 * @returns Promise(string | null)
 */
function selectSerialPort() {

    return SerialPort.list().then(ports => {
        console.log(ports);
        let echidnaPorts = ports.find(device => device.productId === '0043' || device.productId === '7523');        
        console.log(echidnaPorts);
        return echidnaPorts['path']
    });

}

function getPorts() {
    return SerialPort.list().then(ports => {
        return ports.filter(device => device.productId === '0043' || device.productId === '7523');
    });
}

function startBoardInPort(io, port) {
    let board;
    if (port != undefined) {
        console.log(port);
        board = new EchidnaBoard.EchidnaBoard(io, port);
    }

    return board;
}

function startBoard(io, port = null) {

    if (port != null) {        
        console.log(`startBoard in port ${port}, port defined`);
        return Promise.resolve(startBoardInPort(io, port));
    } else {
        return selectSerialPort().then(port => {
            console.log(`startBoard in port ${port}, port searched`);
            return startBoardInPort(io, port);
        });
    }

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

exports.echidnalink = { startBoard, startWebSocket, getPorts }
