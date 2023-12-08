const express = require('express');
const app = express();
const { EchidnaBoard } = require('./EchidnaBoard.js');

function startLink(tray) {
    const server = require('http').createServer(app);

    const io = require('socket.io')(server);

    let board = new EchidnaBoard.EchidnaBoard(io, tray, server);

    const port = process.env.PORT || 3030;

    server.listen(port);
    console.log(`Server listening on http://localhost:${port}`);

    return server;
}

exports.echidnalink = { startLink }