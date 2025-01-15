const { SerialPort } = require('serialport')
const Firmata = require("firmata-io")(SerialPort);
const EventEmitter = require('events');

function writeToTransport(board, data) {
    board.pending++;
    board.transport.write(Buffer.from(data), () => board.pending--);
}

function getValue(d) {
    const combined = (d[1] << 8) | d[0];
    const adjusted = combined >> 4;
    const isNegative = adjusted & 0x0800; // 0x0800 es 0000 1000 0000 0000 en binario
    let decimalValue;
    if (isNegative) {
        // Si es negativo, obtener el complemento a dos
        decimalValue = adjusted - 4096; // 4096 = 2^12
    } else {
        // Si es positivo, el valor es el mismo
        decimalValue = adjusted;
    }

    return decimalValue;
}

Firmata.prototype.systemReset = function () {
    writeToTransport(this, [0xFF]);
}

const LIS3DH_ADDRESS = 0x18;

// Registros del LIS3DH
const LIS3DH_REG_CTRL1 = 0x20; // Registro de configuración del control
const LIS3DH_REG_OUT_X_L = 0x28; // Registro de salida del eje X (byte bajo)

// Configuración para el LIS3DH
const LIS3DH_POWER_ON = 0x07; // Habilita el eje X, Y, Z y modo normal
const LIS3DH_1HZ = 0x10; // Configura el rango de datos a 1 Hz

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

class EchidnaBoard {


    static instance = null;

    constructor() {
        if (EchidnaBoard.instance) {
            return EchidnaBoard.instance; // Retorna la instancia ya creada
        }

        this.eventEmitter = new EventEmitter();
        this.serialport;
        this.board;
        this.isI2C = true;
        EchidnaBoard.instance = this;
    }

    static getInstance() {
        if (!EchidnaBoard.instance) {
            EchidnaBoard.instance = new EchidnaBoard(); // Crea una nueva instancia si no existe
        }
        return EchidnaBoard.instance;
    }

    init(io, portPath, baudRate = 57600) {
        this.io = io;
        console.log(`init board in port ${portPath} and baudRate ${baudRate}`);

        // Lanzamos este evento cada vez que se conecta una placa. Es recogido por Scratch para
        // desactivar todos los pines de entrada que hayan sido configurados y a los que se les 
        // haya registrado un callback de lectura para garantizar que vuelven a registrarse con
        // la nueva placa.
        io.emit('new-board-connected');
        try {
            this.serialport = new SerialPort({
                path: portPath,
                baudRate: baudRate,
            });

            // Manejo de eventos de error en la conexión
            this.serialport.on('error', (err) => {
                console.error(`Error al conectar con el puerto serie: ${err.message}`);
                this.eventEmitter.emit('serialport-error');
            });

            this.serialport.on('open', () => {
                console.log(`connected to port ${portPath} with baudRate ${baudRate}`);

                this.board = new Firmata(this.serialport, () => {
                    this.hello();
                    this.initI2C();
                });

                this.board.on('close', () => {
                    console.log("echidnaboard: conexion lost");
                    this.eventEmitter.emit('board-closed');
                });

                this.board.on('ready', () => {
                    console.log("echidnaboard: board is ready");
                    this.eventEmitter.emit('board-ready');
                })

                io.on("connection", client => {
                    console.log(`client connected with id ${client.id}`);
                    this.define_events(client);
                });

                io.on("disconnect", client => {
                    console.log(`Disconnection of client ${client.id}`);
                });
            });



        } catch (error) {
            console.error(`Error when init port: ${error.message}`);
        }
    }

    hello() {
        // Establece el pin 13 como salida
        this.board.pinMode(13, this.board.MODES.OUTPUT);

        // Enciende y apaga el pin 13 (HIGH) para saber qué placa se ha activad.
        // Útil si se tienen varias placas echidna conectadas
        this.board.digitalWrite(13, this.board.HIGH);
        setTimeout(() => {
            this.board.digitalWrite(13, this.board.LOW);
        }, 2000);
    }

    initI2C() {

        // Inicializa el I2C
        this.board.i2cConfig();

        this.board.i2cReadOnce(LIS3DH_ADDRESS, 0x0F, 1, (data) => {
            console.log(`data ${data}`)
            if (data.length > 0 && data[0] === 0x33) {
                console.log("LIS3DH detectado en la dirección I2C:", LIS3DH_ADDRESS);
                // Configura el LIS3DH
                this.board.i2cWrite(LIS3DH_ADDRESS, LIS3DH_REG_CTRL1, LIS3DH_POWER_ON | LIS3DH_1HZ);

                console.log("LIS3DH configurado. Leyendo datos...");
                this.isI2C = true;
            } else {
                console.log("No se detectó el LIS3DH en la dirección I2C:", LIS3DH_ADDRESS);
                this.isI2C = false;
                //this.board.systemReset();
            }
        });


    }

    resetEchidna() {
        if (!this.board.isReady) return;
        console.log("reseting echidna ...");
        for (let pin in DIGITAL_PINS) {
            this.board.digitalWrite(DIGITAL_PINS[pin], this.board.LOW);
            this.board.analogWrite(DIGITAL_PINS[pin], this.board.LOW);
        }
        console.log("Echidna has been reset");
    }

    configurePin(pinName, mode) {
        console.log("Configuring pin");
        console.log(`pinName: ${pinName}, mode: ${mode}`);
        if (!this.board.isReady) return;

        if (mode == this.board.MODES.INPUT) {
            this.board.pinMode(DIGITAL_PINS[pinName], mode);
            this.board.digitalRead(DIGITAL_PINS[pinName], value => {
                console.log("digital read callback");
                console.log(`{ id: ${pinName}, value: ${value} }`);
                this.io.emit('digitalInputValue', { id: pinName, value: value });
            })
        } else if (mode == this.board.MODES.OUTPUT) {
            this.board.pinMode(DIGITAL_PINS[pinName], mode);
        } else if (mode == this.board.MODES.ANALOG) {
            this.board.pinMode(ANALOG_PINS[pinName], mode);
            this.board.analogRead(ANALOG_PINS[pinName], value => {
                console.log("analog read callback");
                console.log(`{ id: ${pinName}, value: ${value} }`);
                this.io.emit('analogInputValue', { id: pinName, value: value });
            })
        } else if (mode == this.board.MODES.PWM) {
            this.board.pinMode(DIGITAL_PINS[pinName], mode);
        }
    }


    configureAndRead(pin, mode, readType, clientEvent, transform = (v) => v) {
        this.board.pinMode(pin, mode);
        const readFn = readType === 'digital'
            ? this.board.digitalRead.bind(this.board)
            : this.board.analogRead.bind(this.board);

        console.log(readFn);
        readFn(pin, (value) => {
            console.log(`Valor leído del pin ${readType === 'digital' ? '' : 'A'}${pin}: ${value}`);
            this.io.emit(clientEvent, transform(value));
        });
    }

    led(data) {
        console.log(this.board.transport.path)

        if (!this.board.isReady) return;

        let pinName = LEDS[data.name];

        this.configurePin(pinName, this.board.MODES.OUTPUT);

        if (data.action == 'on') {
            this.board.digitalWrite(DIGITAL_PINS[pinName], this.board.HIGH);
        } else if (data.action == 'off') {
            this.board.digitalWrite(DIGITAL_PINS[pinName], this.board.LOW);
        } else {
            console.log(data.action);
            console.log("LED: orden no reconocida");
        }
    }

    rgb(data, board) {
        console.log(data);

        if (!this.board.isReady) return;

        for (let color in RGB) {
            let pinName = RGB[color];
            this.configurePin(pinName, this.board.MODES.PWM);
        }

        this.board.analogWrite(DIGITAL_PINS[RGB["red"]], data.color["red"]);
        this.board.analogWrite(DIGITAL_PINS[RGB["green"]], data.color["green"]);
        this.board.analogWrite(DIGITAL_PINS[RGB["blue"]], data.color["blue"]);
    }

    servo(data) {
        console.log(data)

        if (!this.board.isReady) return;

        // No sé lo que pasa, pero en el momento en que se crean los
        // servos, el pin 9 PWM (rgb rojo) deja de funcionar.
        // Así que en el momento en que se use el servo, el pin 9 se jod
        let pin = data['pin'];
        if (pin != 'd4' && pin != 'd7' && pin != 'd8') {
            console.log("pin no válido para servo")
            return;
        }

        this.board.servoConfig(DIGITAL_PINS[pin], 0, 180);
        let angle = data["angle"];
        this.board.servoWrite(DIGITAL_PINS[pin], angle);
    }

    piezoOnOff(data) {
        console.log(data);

        if (!this.board.isReady) return;

        this.configurePin(PIEZO, this.board.MODES.PWM);

        if (data['action'] == 'on') {
            this.board.analogWrite(DIGITAL_PINS[PIEZO], 100);
        }

        if (data['action'] == 'off') {
            this.board.analogWrite(DIGITAL_PINS[PIEZO], 0);
        }

    }

    piezo(data) {
        console.log(data);

        if (!this.board.isReady) return;

        if (data['action'] == 'playsound') {
            this.configurePin(PIEZO, this.board.MODES.PWM);
            let intensity = 100;
            if ('intensity' in data) {
                intensity = parseFloat(data['intensity']);
            }
            console.log(`Intensity: ${intensity}`)
            this.board.analogWrite(DIGITAL_PINS[PIEZO], intensity);
            setTimeout(() => { this.board.analogWrite(DIGITAL_PINS[PIEZO], 0); }, data.duration)
        }


    }

    digitalOutput(data) {
        console.log(data);

        if (!this.board.isReady) return;

        this.configurePin(data.id, this.board.MODES.OUTPUT);

        this.board.digitalWrite(DIGITAL_PINS[data.id], data.value);
    }

    digitalInput(data) {
        console.log(`function 'digitalInput with data: ${JSON.stringify(data)}`);

        if (!this.board.isReady) return;
        console.log(`board is ready in function digitalInput`);

        this.configurePin(data.id, this.board.MODES.INPUT);

    }

    analogInput(data, io) {
        console.log(data);

        if (!this.board.isReady) return;

        this.configurePin(data.id, this.board.MODES.ANALOG);
    }

    define_events(client) {

        /**
         * TODO: candidata a ser borrada
         */
        client.on('join', function (handshake) {
            console.log("HANDSHAKEEEEEE");
            console.log(handshake);
        });

        client.on('client_disconnect', data => {

            this.resetEchidna();
            console.log(`Cliente con id ${client.id} desconectado`);
        })

        client.on('reset', data => {
            console.log("reset event fired");
            this.resetEchidna();
        });

        // Outputs
        client.on('led', data => {
            console.log("led event fired");
            this.led(data);
        });

        client.on('rgb', data => {
            console.log("rgb event fired");
            this.rgb(data);
        });

        client.on('servo', data => {
            console.log("servo event fired")
            this.servo(data);
        });

        client.on('piezo-on-off', data => {
            console.log("piezo-on-off event fired")
            this.piezoOnOff(data);
        });

        client.on('piezo', data => {
            console.log("piezo event fired");
            this.piezo(data);
        });

        client.on('piezo-analog', data => {
            console.log("piezo-analog event fired");
            this.piezo(data);
        });

        client.on('digitalOutput', data => {
            console.log("digitalOutput event fired")
            this.digitalOutput(data);
        })

        client.on('digitalInput', data => {
            console.log("digitalInput event fired");
            this.digitalInput(data);
        })

        client.on('analogInput', data => {
            console.log("analogInput event fired")
            this.analogInput(data);
        })


        client.on('digital-input', (msg) => {
            console.log(msg);
            const pin = DIGITAL_PINS[msg.pin];
            this.configureAndRead(pin, this.board.MODES.INPUT, 'digital', `digital-input-${msg.pin}`);
        });

        client.on('read-button', (msg) => {
            console.log(msg);
            const pin = msg.button === 'sr' ? '2' : '3';
            this.configureAndRead(pin, this.board.MODES.INPUT, 'digital', `button-${msg.button}`);
        });

        client.on('read-accelerometer', (msg) => {
            console.log(msg);
            if (this.isI2C) {
                // Solicita lectura de 6 bytes: X_L, X_H, Y_L, Y_H, Z_L, Z_H
                // El operador | 0x80 activa el modo "auto increment" para permitir la
                // lectura secuencial de múltiples registros.

                this.board.i2cRead(LIS3DH_ADDRESS, LIS3DH_REG_OUT_X_L | 0x80, 6, (data) => {
                    //console.log(data);
                    const x = getValue(data.slice(0, 2)); // Combina bytes y ajusta el formato
                    const y = getValue(data.slice(2, 4));
                    const z = getValue(data.slice(4, 6));

                    // Convierte los valores a G (depende del rango configurado, aquí asumimos ±2G)
                    const scale = 0.001; // Escala para ±2G
                    this.io.emit('accelerometer-x', (x * scale).toFixed(3));
                    this.io.emit('accelerometer-y', (y * scale).toFixed(3));
                    this.io.emit('accelerometer-z', (z * scale).toFixed(3));

                    //console.log(`X: ${(x * scale).toFixed(3)} G, Y: ${(y * scale).toFixed(3)} G, Z: ${(z * scale).toFixed(3)} G`);
                })


            } else {
                const pin = msg.pos === 'x' ? '2' : '3';
                this.configureAndRead(pin, this.board.MODES.ANALOG, 'analog', `accelerometer-${msg.pos}`);
            }

        });

        client.on('analog-input', (msg) => {
            console.log(msg);
            const pin = ANALOG_PINS[msg.pin];
            this.configureAndRead(pin, this.board.MODES.ANALOG, 'analog', `analog-input-${msg.pin}`);
        });

        client.on('read-joystick', (msg) => {
            console.log(msg);
            const pin = msg.pos === 'x' ? '0' : '1';
            this.configureAndRead(pin, this.board.MODES.ANALOG, 'analog', `joystick-${msg.pos}`);
        });

        client.on('read-light', () => {
            const pin = '5';
            this.configureAndRead(pin, this.board.MODES.ANALOG, 'analog', `light`);
        });

        client.on('read-temperature', () => {
            const pin = '6';
            this.configureAndRead(
                pin,
                this.board.MODES.ANALOG,
                'analog',
                `temperature`,
                (value) => parseFloat(0.48828125 * value).toFixed(2)
            );
        });

        client.on('read-microphone', () => {
            const pin = '7';
            this.configureAndRead(pin, this.board.MODES.ANALOG, 'analog', 'microphone');
        })


        client.on('activate-i2c', (message, callback) => {
            //this.board.systemReset();
            //client.emit('new-board-connected');
            // Dirección I2C del LIS3DH (puede ser 0x18 o 0x19 dependiendo de tu modelo)
            const LIS3DH_ADDRESS = 0x18;

            // Registros del LIS3DH
            const LIS3DH_REG_CTRL1 = 0x20; // Registro de configuración del control
            const LIS3DH_REG_OUT_X_L = 0x28; // Registro de salida del eje X (byte bajo)

            // Configuración para el LIS3DH
            const LIS3DH_POWER_ON = 0x07; // Habilita el eje X, Y, Z y modo normal
            const LIS3DH_1HZ = 0x10; // Configura el rango de datos a 1 Hz


            // Inicializa el I2C
            this.board.i2cConfig();

            // Configura el LIS3DH
            this.board.i2cWrite(LIS3DH_ADDRESS, LIS3DH_REG_CTRL1, LIS3DH_POWER_ON | LIS3DH_1HZ);

            console.log("LIS3DH configurado. Leyendo datos...");

            callback("OK");

        })

        client.on('deactivate-i2c', () => {
            this.board.systemReset();
            client.emit('new-board-connected');
        })

    }
    // Función para cerrar el puero serie a voluntad. Se usa justo antes de
    // cambiar de puerto.
    closeBoard() {
        this.serialport.close((err) => {
            if (err) {
                console.error('Error al cerrar el puerto serie:', err.message);
            } else {
                console.log('Puerto serie cerrado correctamente');
            }
        });
    }

}

exports.EchidnaBoard = { EchidnaBoard }