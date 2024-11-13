const { SerialPort } = require('serialport')
const Firmata = require("firmata-io")(SerialPort);
const EventEmitter = require('events');

const TEXTS = {
    ERROR: 'Error',
    PERFECT: 'Perfecto!',
    READY: 'Echidna está conectado y listo para ser controlado con Scratch!',
    NOT_CONNECTED: 'No encuentro al echidna, asegurate de que está conectado.'
}

const LEDS = {
    red: 'd13',
    yellow: 'd12',
    green: 'd11'
};

const RGB = {
    red: 'd9',
    green: 'd5',
    blue: 'd6'
};

const PIEZO = 'd10';

const DIGITAL_PINS = {
    d2: '2',
    d3: '3',
    d4: '4',
    d5: '5',
    d6: '6',
    d7: '7',
    d8: '8',
    d9: '9',
    d10: '10',
    d11: '11',
    d12: '12',
    d13: '13',
}

const ANALOG_PINS = {
    a0: '0',
    a1: '1',
    a2: '2',
    a3: '3',
    a4: '4',
    a5: '5',
    a6: '6',
    a7: '7'
}


function resetEchidna(board) {
    if (!board.isReady) return;
    console.log("reseting echidna ...");
    for (let pin in DIGITAL_PINS) {
        board.digitalWrite(DIGITAL_PINS[pin], board.LOW);
        board.analogWrite(DIGITAL_PINS[pin], board.LOW);
    }
    console.log("Echidna has been reset");
}

function configurePin(pinName, mode, board, io = null) {
    if (!board.isReady) return;

    if (mode == board.MODES.INPUT) {
        board.pinMode(DIGITAL_PINS[pinName], mode);
        board.digitalRead(DIGITAL_PINS[pinName], function (value) {
            io.emit('digitalInputValue', { id: pinName, value: value });
        })
    } else if (mode == board.MODES.OUTPUT) {
        board.pinMode(DIGITAL_PINS[pinName], mode);
    } else if (mode == board.MODES.ANALOG) {
        board.pinMode(ANALOG_PINS[pinName], mode);
        board.analogRead(ANALOG_PINS[pinName], function (value) {
            io.emit('analogInputValue', { id: pinName, value: value });
        })
    } else if (mode == board.MODES.PWM) {
        board.pinMode(DIGITAL_PINS[pinName], mode);
    }
}

function led(data, board) {
    console.log(data)

    if (!board.isReady) return;

    let pinName = LEDS[data.name];

    configurePin(pinName, board.MODES.OUTPUT, board);

    if (data.action == 'on') {
        board.digitalWrite(DIGITAL_PINS[pinName], board.HIGH);
    } else if (data.action == 'off') {
        board.digitalWrite(DIGITAL_PINS[pinName], board.LOW);
    } else {
        console.log(data.action);
        console.log("LED: orden no reconocida");
    }
}

function rgb(data, board) {
    console.log(data);

    if (!board.isReady) return;

    for (let color in RGB) {
        let pinName = RGB[color];
        configurePin(pinName, board.MODES.PWM, board);
    }

    if (data.action == 'color') {
        board.analogWrite(DIGITAL_PINS[RGB["red"]], data.color["red"]);
        board.analogWrite(DIGITAL_PINS[RGB["green"]], data.color["green"]);
        board.analogWrite(DIGITAL_PINS[RGB["blue"]], data.color["blue"]);
    } else {
        console.log(data.action);
        console.log("RGB: orden no reconocida");
    }
}

function servo(data, board) {
    console.log(data)
    
    if (!board.isReady) return;    

    // No sé lo que pasa, pero en el momento en que se crean los
    // servos, el pin 9 PWM (rgb rojo) deja de funcionar.
    // Así que en el momento en que se use el servo, el pin 9 se jod
    let pin = data['pin'];
    if (pin != 'd4' && pin != 'd7' && pin != 'd8') {
        console.log("pin no válido para servo")
        return;
    }

    board.servoConfig(DIGITAL_PINS[pin], 0, 180);
    let angle = data["angle"];
    board.servoWrite(DIGITAL_PINS[pin], angle);
}

function piezoOnOff(data, board) {
    console.log(data);

    if (!board.isReady) return;

    configurePin(PIEZO, board.MODES.PWM, board);

    if (data['action'] == 'on') {
        board.analogWrite(DIGITAL_PINS[PIEZO], 100);
    }

    if (data['action'] == 'off') {
        board.analogWrite(DIGITAL_PINS[PIEZO], 0);
    }

}

function piezo(data, board) {
    console.log(data);

    if (!board.isReady) return;

    if (data['action'] == 'playsound') {
        configurePin(PIEZO, board.MODES.PWM, board);
        let intensity = 100;
        if ('intensity' in data) {
            intensity = parseFloat(data['intensity']);
        }
        console.log(`Intensity: ${intensity}`)
        board.analogWrite(DIGITAL_PINS[PIEZO], intensity);
        setTimeout(() => { board.analogWrite(DIGITAL_PINS[PIEZO], 0); }, data.duration)
    }


}

function playSong(data, board) {
    console.log(data);

    if (!board.isReady) return;

    let piezo = new five.Piezo(DIGITAL_PINS[PIEZO]);
    piezo.play({
        // song is composed by a string of notes
        // a default beat is set, and the default octave is used
        // any invalid note is read as "no note"
        song: data.melody,
        beats: 1 / 4,
        tempo: data.tempo
    })
}

function digitalOutput(data, board) {
    console.log(data);

    if (!board.isReady) return;

    configurePin(data.id, board.MODES.OUTPUT, board);

    board.digitalWrite(DIGITAL_PINS[data.id], data.value);
}

function digitalInput(data, board, io) {
    console.log(data);

    if (!board.isReady) return;

    configurePin(data.id, board.MODES.INPUT, board, io);

    /* board.pins[data.id].query(function(state) {
        io.emit('digitalInputValue', { id: data.id, value: state.value })
    }) */
}

function analogInput(data, board, io) {
    console.log(data);

    if (!board.isReady) return;

    configurePin(data.id, board.MODES.ANALOG, board, io);
}

function define_events(io, board) {
    return function (client) {
        // client es un socket que se usa para que desde Scratch se 
        // puedan emitir ordenes de control al proceso main de electron
        console.log("Cliente conectado con id: " + client.id);

        /**
         * TODO: candidata a ser borrada
         */
        client.on('join', function (handshake) {
            console.log("HANDSHAKEEEEEE");
            console.log(handshake);
        });

        client.on('client_disconnect', data => {

            resetEchidna(board);
            console.log("Cliente desconectado ..." + data.id);
        })

        client.on('reset', data => {
            console.log("Reset event fired");
            resetEchidna(board);
        });

        // Outputs
        client.on('led', data => {
            console.log("led event");    
            led(data, board);
        });

        client.on('rgb', data => {
            console.log("rgb event");            
            rgb(data, board);
        });

        client.on('servo', data => {
            console.log("servo event")            
            servo(data, board);
        });

        client.on('piezo-on-off', data => {
            console.log("piezo-on-off event")            
            piezoOnOff(data, board);
        });

        client.on('piezo', data => {
            console.log("piezo event");        
            piezo(data, board);
        });

        client.on('piezo-analog', data => {
            console.log("piezo-analog event");        
            piezo(data, board);
        });

        client.on('play-song', data => {
            console.log("play-song event")            
            playSong(data, board);
        });

        client.on('digitalOutput', data => {
            console.log("digitalOutput event")            
            digitalOutput(data, board);
        })

        client.on('digitalInput', data => {
            console.log("digitalInput event");
            digitalInput(data, board, io);
        })

        client.on('analogInput', data => {
            console.log("analogInput event")            
            analogInput(data, board, io);
        })
    }
}

function EchidnaBoard(io, portPath) {

    console.log(`Connecting a EchidnaBoard in port ${portPath}`)

    // Para pasar notificaciones de conexión dentro del proceso main
    this.eventEmitter = new EventEmitter();

    // Función para cerrar el puero serie a voluntad. Se usa justo antes de
    // cambiar de puerto.
    this.closeBoard = () => {
        this.serialport.close((err) => {
            if (err) {
                console.error('Error al cerrar el puerto serie:', err.message);
            } else {
                console.log('Puerto serie cerrado correctamente');
            }
        });
    }


    try {
        this.serialport = new SerialPort({
            path: portPath,
            baudRate: 57600,
        });

        // Manejo de eventos de error en la conexión
        this.serialport.on('error', (err) => {
            console.error(`Error al conectar con el puerto serie: ${err.message}`);
            this.eventEmitter.emit('serialport-error');
        });

        this.serialport.on('open', () => {
            console.log(`Conectado al puerto serie en ${portPath} con baudRate 57600.`);

            this.board = new Firmata(this.serialport, () => {
                // Establece el pin 13 como salida
                this.board.pinMode(13, this.board.MODES.OUTPUT);

                // Enciende y apaga el pin 13 (HIGH) para saber qué placa se ha activad.
                // Útil si se tienen varias placas echidna conectadas
                this.board.digitalWrite(13, this.board.HIGH);
                setTimeout(() => {
                    this.board.digitalWrite(13, this.board.LOW);
                }, 2000);
            });

            this.board.on('close', () => {
                console.log("echidnaboard: Se ha perdido la conexión con la placa");
                this.eventEmitter.emit('board-closed');
            });

            this.board.on('ready', () => {
                console.log("echidnaboard: placa lista");
                this.eventEmitter.emit('board-ready');
            })

            io.on("connection", define_events(io, this.board));
            io.on("disconnect", function () {
                console.log('Disconnection ...');
                console.log(client);
            });
        });



    } catch (error) {
        console.error(`Error al intentar inicializar el puerto serie: ${error.message}`);
    }
}

exports.EchidnaBoard = { EchidnaBoard }