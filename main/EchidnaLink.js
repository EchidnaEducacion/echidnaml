const http = require("http");
const { Server } = require("socket.io");
const os = require('os');
const { SerialPort } = require('serialport');
const { EchidnaBoard } = require('./EchidnaBoard.js');

/**
 * @returns Promise(string | null)
 */
function selectSerialPortPath() {

    return SerialPort.list().then(ports => {
        console.log(ports);
        let echidnaPorts = ports.find(device => device.productId === '0043' || device.productId === '7523');        
        
        return (echidnaPorts == undefined)? null : echidnaPorts['path']
    });

}

function getPorts() {
    return SerialPort.list().then(ports => {
        return ports.filter(device => device.productId === '0043' || device.productId === '7523');
    });
}

function startBoardInPort(io, portPath) {
    let board;
    if (portPath != undefined) {        
        board = EchidnaBoard.EchidnaBoard.getInstance();
        console.log(`board created in port ${portPath}`);
    }

    return {board, portPath};
}

function startBoard(io, portPath = null) {

    if (portPath != null) {        
        console.log(`startingBoard in port ${portPath}, port defined`);
        return Promise.resolve(startBoardInPort(io, portPath));
    } else {
        return selectSerialPortPath().then(portPath => {
            console.log(`startingBoard in port ${portPath}, the port has been found automatically.`);
            return startBoardInPort(io, portPath);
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
    console.log(`webSocket server (io) listening on http://localhost:${httpPort}`);

    return io;
}

exports.echidnalink = { startBoard, startWebSocket, getPorts }
