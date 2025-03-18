const { SerialPort } = require('serialport')
const Firmata = require("firmata-io")(SerialPort);
const EventEmitter = require('events');

/**
 * Escribe datos en el transporte serie de la placa.
 * @param {object} board - La instancia de la placa.
 * @param {Array} data - Los datos a escribir en el transporte.
 */
function writeToTransport(board, data) {
    board.pending++;
    board.transport.write(Buffer.from(data), () => board.pending--);
}

/**
 * Convierte los datos del acelerómetro I2C a un valor decimal.
 * @param {Array} d - Datos del acelerómetro.
 * @returns {number} - Valor decimal ajustado del acelerómetro.
 */
function getI2CAccelerometerValue(d) {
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

/**
 * Reinicia el sistema Firmata de la placa.
 */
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
const LIS3DH_100HZ = 0x50; // Configura el rango de datos a 100 Hz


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
        this.eventEmitter = new EventEmitter();
        this.serialport = null;
        this.board = null;
        this.isI2C = true; // suponemos que la placa es I2C
        EchidnaBoard.instance = this;
    }

    static getInstance() {
        if (!EchidnaBoard.instance) {
            EchidnaBoard.instance = new EchidnaBoard(); // Crea una nueva instancia si no existe
        }
        return EchidnaBoard.instance;
    }

    /**
     * Inicializa la placa Echidna con el puerto y la velocidad de baudios especificados.
     * @param {object} io - La instancia del servidor WebSocket.
     * @param {string} portPath - El path del puerto serie.
     * @param {number} baudRate - La velocidad de baudios para la conexión serie.
     */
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
                    // Si la placa no es I2C no hacemos la inicialización de I2C.
                    // La primera vez que se pasa por aquí `this.isI2C` es true pues
                    // así lo hemos supuesto en la creación del objeto `EchidnaBoard`,
                    // pero en la función `this.initI2C` se comprueba si realmente es 
                    // o no I2C y se asigna a `this.isI2C` el valor false si no lo es.
                    // Además, en esa misma función se llama al evento `change-port` para
                    // que se comience el proceso de crear el puerto y la conexión firmata
                    // desde el principio, pero cuando se llega a este punto, al ser 
                    // `this.isI2C` false, no se vuelve a realizar la llamada a `this.initI2C`
                    // la cual deja al software colgado cuando el valor de A5 es bajo, es decir
                    // cuando hay poca luz sobre la LDR. Como sabemos que no es I2C, no
                    // tenemos que llamar a `this.initI2C`.
                    if(!this.isI2C) return;
                    this.initI2C(portPath);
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

    /**
     * Realiza una señal visual en la placa para indicar que está activa.
     */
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

    /**
     * Inicializa la comunicación I2C con el acelerómetro LIS3DH.
     * @param {string} portPath - El path del puerto serie.
     */
    initI2C(portPath) {

        // Inicializa el I2C
        this.board.i2cConfig();

        let isResponseReceived = false;

        // La función `this.board.i2cReadOnce`, si el valor de A5 es bajo (poca luz en LDR),
        // deja al sofware colgado. Este timeout espera un tiempo de 3 segundos. Si 
        // `isResponseReceived` es true (se recibió respuesta y todo fue bien), no se ejecuta
        // nada, pero si es false (aún no se ha pasado por la linea 206 (`isResponseReceived = true))
        // se pone `this.isI2C` a false y se hace un cambio de puerto (al mismo puerto), lo cual
        // vuelve a realizar el proceso de apertura de puerto y creación de la conexión firmata.
        // Esta vez, sin embargo, no se llamará a `this.initI2C`, pues ya no es nacesario al conocer que
        // la placa no es I2C, evitando la llamada a `this.board.i2cReadOnce` que deja la placa colgada 
        // hasta que A5 tiene un nivel alto (suficiente luz en la LDR).
        const timeoutId = setTimeout(() => {
            if (!isResponseReceived) {
                console.error("Timeout: No se recibió respuesta del dispositivo I2C.");
                this.isI2C = false;
                this.eventEmitter.emit('change-port', portPath);                
                //this.board.systemReset(); // O maneja el error de otra forma
            }
        }, 3000);
        
        this.board.i2cReadOnce(LIS3DH_ADDRESS, 0x0F, 1, (data) => {
            console.log(`data ${data}`);
            clearTimeout(timeoutId); // Cancela el temporizador si se recibe una respuesta
            isResponseReceived = true;

            if (data.length > 0 && data[0] === 0x33) {
                console.log("LIS3DH detectado en la dirección I2C:", LIS3DH_ADDRESS);
                // Configura el LIS3DH
                this.board.i2cWrite(LIS3DH_ADDRESS, LIS3DH_REG_CTRL1, LIS3DH_POWER_ON | LIS3DH_100HZ);

                console.log("LIS3DH configurado. Leyendo datos...");
                this.isI2C = true;
            } else {
                console.log("No se detectó el LIS3DH en la dirección I2C:", LIS3DH_ADDRESS);
                this.isI2C = false;
                this.board.systemReset();
            }
        });


    }

    /**
     * Restablece todos los pines digitales y analógicos de la placa Echidna.
     */
    resetEchidna() {
        if (!this.board.isReady) return;
        console.log("reseting echidna ...");
        for (let pin in DIGITAL_PINS) {
            this.board.digitalWrite(DIGITAL_PINS[pin], this.board.LOW);
            this.board.analogWrite(DIGITAL_PINS[pin], this.board.LOW);
        }
        console.log("Echidna has been reset");
    }


    /**
     * Configura un pin para lectura y emite el valor leído a través de un evento.
     * @param {number} pin - El número del pin a configurar.
     * @param {number} mode - El modo del pin (entrada/salida).
     * @param {string} readType - El tipo de lectura ('digital' o 'analog').
     * @param {string} clientEvent - El evento a emitir con el valor leído.
     * @param {function} transform - Función opcional para transformar el valor leído.
     */
    configurePinAndRead(pin, mode, readType, clientEvent, transform = (v) => v) {
        this.board.pinMode(pin, mode);
        const readFn = readType === 'digital'
            ? this.board.digitalRead.bind(this.board)
            : this.board.analogRead.bind(this.board);

        readFn(pin, (value) => {
            //console.log(`Valor leído del pin ${readType === 'digital' ? '' : 'A'}${pin}: ${value}`);
            this.io.emit(clientEvent, transform(value));
        });
    }

    //
    // Funciones para controlar los actuadores
    //

    /**
     * Controla el estado de un LED en la placa.
     * @param {object} data - Datos que contienen el nombre del LED y la acción ('on' o 'off').
     */
    led(data) {
        if (!this.board.isReady) return;

        let pinName = LEDS[data.name];

        this.board.pinMode(DIGITAL_PINS[pinName], this.board.MODES.OUTPUT);

        if (data.action == 'on') {
            this.board.digitalWrite(DIGITAL_PINS[pinName], this.board.HIGH);
        } else if (data.action == 'off') {
            this.board.digitalWrite(DIGITAL_PINS[pinName], this.board.LOW);
        } else {
            console.log(data.action);
            console.log("LED: orden no reconocida");
        }
    }

    /**
     * Controla el color de un LED RGB en la placa.
     * @param {object} data - Datos que contienen los valores de color para el LED RGB.
     */
    rgb(data) {
        if (!this.board.isReady) return;

        for (let color in RGB) {
            let pinName = RGB[color];
            this.board.pinMode(DIGITAL_PINS[pinName], this.board.MODES.PWM);
        }

        this.board.analogWrite(DIGITAL_PINS[RGB["red"]], data.color["red"]);
        this.board.analogWrite(DIGITAL_PINS[RGB["green"]], data.color["green"]);
        this.board.analogWrite(DIGITAL_PINS[RGB["blue"]], data.color["blue"]);
    }

    /**
     * Ajusta la intensidad del LED verde en la placa.
     * @param {object} data - Datos que contienen la intensidad deseada.
     */
    greenIntensity(data) {
        console.log(data);
        if (!this.board.isReady) return;

        let pinName = LEDS['green'];
        this.board.pinMode(DIGITAL_PINS[pinName], this.board.MODES.PWM);

        this.board.analogWrite(DIGITAL_PINS[pinName], data.intensity);
    }

    /**
     * Controla el ángulo de un servo conectado a la placa.
     * @param {object} data - Datos que contienen el pin y el ángulo del servo.
     */
    servo(data) {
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

    /**
     * Controla el estado de un zumbador piezoeléctrico en la placa.
     * @param {object} data - Datos que contienen la acción ('on' o 'off').
     */
    piezoOnOff(data) {
        if (!this.board.isReady) return;

        this.board.pinMode(DIGITAL_PINS[PIEZO], this.board.MODES.PWM);

        if (data['action'] == 'on') {
            this.board.analogWrite(DIGITAL_PINS[PIEZO], 100);
        }

        if (data['action'] == 'off') {
            this.board.analogWrite(DIGITAL_PINS[PIEZO], 0);
        }

    }

    /**
     * Establece el estado de un pin digital como salida en la placa.
     * @param {object} data - Datos que contienen el pin y el valor a escribir.
     */
    digitalOutput(data) {
        if (!this.board.isReady) return;

        this.board.pinMode(DIGITAL_PINS[data.id], this.board.MODES.OUTPUT);

        this.board.digitalWrite(DIGITAL_PINS[data.id], data.value);
    }

    //
    // FIN Funciones para controlar los actuadores
    //

    /**
     * Define los eventos de entrada y salida para la comunicación con el cliente.
     * @param {object} client - La instancia del cliente conectado.
     */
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

        client.on('green-intensity', data => {
            console.log("green-intensity event fired");
            this.greenIntensity(data);
        })

        client.on('servo', data => {
            console.log("servo event fired")
            this.servo(data);
        });

        client.on('piezo-on-off', data => {
            console.log("piezo-on-off event fired")
            this.piezoOnOff(data);
        });

        client.on('digitalOutput', data => {
            console.log("digitalOutput event fired")
            this.digitalOutput(data);
        })

        // Inputs

        client.on('digital-input', (msg) => {
            console.log(msg);
            const pin = DIGITAL_PINS[msg.pin];
            this.configurePinAndRead(pin, this.board.MODES.INPUT, 'digital', `digital-input-${msg.pin}`);
        });

        client.on('read-button', (msg) => {
            //console.log(msg);
            const pin = msg.button === 'sr' ? '2' : '3';
            this.configurePinAndRead(pin, this.board.MODES.INPUT, 'digital', `button-${msg.button}`);
        });

        client.on('analog-input', (msg) => {
            //console.log(msg);
            const pin = ANALOG_PINS[msg.pin];
            this.configurePinAndRead(pin, this.board.MODES.ANALOG, 'analog', `analog-input-${msg.pin}`);
        });

        client.on('read-joystick', (msg) => {
            //console.log(msg);
            const pin = msg.pos === 'x' ? '0' : '1';
            this.configurePinAndRead(pin, this.board.MODES.ANALOG, 'analog', `joystick-${msg.pos}`);
        });

        client.on('read-light', () => {
            const pin = this.isI2C ? '3' : '5';
            this.configurePinAndRead(pin, this.board.MODES.ANALOG, 'analog', `light`);
        });

        client.on('read-temperature', () => {
            const pin = '6';
            this.configurePinAndRead(
                pin,
                this.board.MODES.ANALOG,
                'analog',
                `temperature`,
                (value) => parseFloat(0.48828125 * value).toFixed(2)
            );
        });

        client.on('read-microphone', () => {
            const pin = '7';
            this.configurePinAndRead(pin, this.board.MODES.ANALOG, 'analog', 'microphone');
        })

        client.on('read-mkmk', msg => {
            console.log(msg)
            let pins = {
                'i0': '0',
                'i1': '1',
                'i2': '2',
                'i3': '3',
                'i4': '4',
                'i5': '5',
                'i6': '2',
                'i7': '3'
            }

            if (this.isI2C) {
                pins['i4'] = '6';
                pins['i5'] = '7';
            } 

            let pin = pins[msg.pin]
            
            console.log(['i6', 'i7'].indexOf(msg.pin) > -1);
            console.log(this.isI2C);
            if(['i6', 'i7'].includes(msg.pin)){   
                this.configurePinAndRead(                
                    pin, 
                    this.board.MODES.INPUT,
                    'digital',
                    `mkmk-input-${msg.pin}`,
                    v => v == 1 
                );
            } else {
                this.configurePinAndRead(
                    pin,
                    this.board.MODES.ANALOG,
                    'analog',
                    `mkmk-input-${msg.pin}`,
                    v => v > 100
                );
            }            
        })

        client.on('read-accelerometer', (msg) => {
            //console.log(msg);
            if (this.isI2C) {
                // Solicita lectura de 6 bytes: X_L, X_H, Y_L, Y_H, Z_L, Z_H
                // El operador | 0x80 activa el modo "auto increment" para permitir la
                // lectura secuencial de múltiples registros.

                this.board.i2cRead(LIS3DH_ADDRESS, LIS3DH_REG_OUT_X_L | 0x80, 6, (data) => {
                    //console.log(data);
                    const x = getI2CAccelerometerValue(data.slice(0, 2)); // Combina bytes y ajusta el formato
                    const y = getI2CAccelerometerValue(data.slice(2, 4));
                    const z = getI2CAccelerometerValue(data.slice(4, 6));

                    // Convierte los valores a G (depende del rango configurado, aquí asumimos ±2G)
                    const scale = 0.001; // Escala para ±2G
                    this.io.emit('accelerometer-x', (x * scale).toFixed(3));
                    this.io.emit('accelerometer-y', (y * scale).toFixed(3));
                    this.io.emit('accelerometer-z', (z * scale).toFixed(3));

                    //console.log(`X: ${(x * scale).toFixed(3)} G, Y: ${(y * scale).toFixed(3)} G, Z: ${(z * scale).toFixed(3)} G`);
                })


            } else {
                const pin = msg.pos === 'x' ? '2' : '3';
                this.configurePinAndRead(pin, this.board.MODES.ANALOG, 'analog', `accelerometer-${msg.pos}`);
            }

        });

    }
    // Función para cerrar el puero serie a voluntad. Se usa justo antes de
    // cambiar de puerto.
    /**
     * Cierra el puerto serie de la placa de forma controlada.
     */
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
