const http = require("http");
const { Server } = require("socket.io");
const { SerialPort } = require('serialport');
const { EchidnaBoard } = require('./EchidnaBoard.js');

/**
 * Selecciona automáticamente el puerto serie de la placa Echidna.
 * @returns Promise(string | null) - Devuelve el path del puerto serie o null si no se encuentra.
 */
function selectSerialPortPath() {

    return SerialPort.list().then(ports => {
        console.log(ports);
        let echidnaPorts = ports.find(device => device.productId === '0043' || device.productId === '7523');

        return (echidnaPorts == undefined) ? null : echidnaPorts['path']
    });

}

/**
 * Obtiene una lista de puertos serie disponibles que corresponden a la placa Echidna.
 * @returns Promise(Array) - Devuelve un array de objetos de puertos serie.
 */
function getPorts() {
    return SerialPort.list().then(ports => {
        return ports.filter(device => device.productId === '0043' || device.productId === '7523');
    });
}

/**
 * Inicia la placa en el puerto especificado.
 * @param {string} portPath - El path del puerto serie.
 * @returns {object} - Un objeto que contiene la instancia de la placa y el path del puerto.
 */
function startBoardInPort(portPath) {
    let board;
    if (portPath != undefined) {
        board = EchidnaBoard.EchidnaBoard.getInstance();
        console.log(`board created in port ${portPath}`);
    }

    return { board, portPath };
}

/**
 * Inicia la placa en el puerto especificado o selecciona uno automáticamente.
 * @param {string|null} portPath - El path del puerto serie o null para selección automática.
 * @returns Promise(object) - Devuelve un objeto que contiene la instancia de la placa y el path del puerto.
 */
function startBoard(portPath = null) {

    if (portPath != null) {
        console.log(`startingBoard in port ${portPath}, port defined`);
        return Promise.resolve(startBoardInPort(portPath));
    } else {
        return selectSerialPortPath().then(portPath => {
            console.log(`startingBoard in port ${portPath}, the port has been found automatically.`);
            return startBoardInPort(portPath);
        });
    }

}

/**
 * Inicia un servidor WebSocket para la comunicación con la placa.
 * @returns {Server} - Devuelve la instancia del servidor WebSocket.
 */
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
