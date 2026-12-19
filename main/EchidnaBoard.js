const { SerialPort } = require('serialport')
const Firmata = require("firmata-io")(SerialPort);
const EventEmitter = require('events');
const { BoardCommands } = require('../gui/src/hardware/BoardCommands.cjs');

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
 * Reinicia el sistema Firmata de la placa.
 */
Firmata.prototype.systemReset = function () {
    writeToTransport(this, [0xFF]);
}

const LIS3DH_ADDRESS = 0x18;

// Registros del LIS3DH
const LIS3DH_REG_CTRL1 = 0x20; // Registro de configuración del control

// Configuración para el LIS3DH
const LIS3DH_POWER_ON = 0x07; // Habilita el eje X, Y, Z y modo normal
const LIS3DH_100HZ = 0x50; // Configura el rango de datos a 100 Hz


class ElectronBoardAdapter extends BoardCommands {

    static instance = null;

    constructor() {
        super();
        this.eventEmitter = new EventEmitter();
        this.serialport = null;
        this.board = null;
        this.isI2C = null;
        this.boardBlockedDueToLowLevelInA5 = false;
        this.firmataNotDetected = false;
        this.greenPWM = false;
        ElectronBoardAdapter.instance = this;
    }

    static getInstance() {
        if (!ElectronBoardAdapter.instance) {
            ElectronBoardAdapter.instance = new ElectronBoardAdapter(); // Crea una nueva instancia si no existe
        }
        ElectronBoardAdapter.instance.rgbActivated = false;
        return ElectronBoardAdapter.instance;
    }

    /**
     * Inicializa la placa Echidna con el puerto y la velocidad de baudios especificados.
     * @param {object} io - La instancia del servidor WebSocket.
     * @param {string} portPath - El path del puerto serie.
     * @param {number} baudRate - La velocidad de baudios para la conexión serie.
     */
    init(io, portPath, baudRate = 57600) {

        console.log("EchidnaBoard is being initializing ...");
        this.io = io;
        this.portPath = portPath;  // Guardar el puerto para poder usarlo aunque Firmata no responda

        /**
         * El evento 'board-searching' se emite desde main.js antes de llamar a startBoard,
         * para asegurar que el GUI lo recibe después de estar completamente cargado.
         */

        /**
         * Si `this.boardBlockedDueToLowLevelInA5` es true es porque la placa es `black` y hay poca luz (A5 es low)
         * y el código asociado al temporizador se ejecutó al realizar la consulta I2C para detectar el LIS3DH.
         * Entonces restauramos el valor de `this.boardBlockedDueToLowLevelInA5` a `false` para dejarlo 
         * preparado para el siguiente cambio de placa. Además, no cambiamos `this.isI2C`, que es `false`. 
         * Esto evitará que se llame la función de inicialización y configuración `this.initI2C()`.
         * 
         * Si `this.boardBlockedDueToLowLevelInA5` es false, es porque se está realizando el inicio de una placa
         * y el flujo de detección está iniciándose.
         * 
         * Ver la explicación sobre este extraño fenómeno en el apartado:
         * `# El problema del sensor de luz A5 y la detección del tipo de placa` del README.md
         */
        if (this.boardBlockedDueToLowLevelInA5) {
            this.boardBlockedDueToLowLevelInA5 = false;
        } else {
            this.isI2C = true; // suponemos que la placa es I2C
        }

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

                let firmataReady = false;

                // Timeout para detectar si Firmata no está instalado (10 segundos)
                const firmataTimeout = setTimeout(() => {
                    if (!firmataReady) {
                        console.error('Timeout: Firmata no responde. Es posible que no esté instalado en la placa.');
                        // Marcar que fue por falta de Firmata para evitar notificación de desconexión
                        this.firmataNotDetected = true;
                        this.eventEmitter.emit('firmata-not-detected');
                        // Cerrar el puerto para evitar que quede bloqueado
                        if (this.serialport && this.serialport.isOpen) {
                            this.serialport.close();
                        }
                    }
                }, 10000);

                this.board = new Firmata(this.serialport, () => {
                    firmataReady = true;
                    clearTimeout(firmataTimeout);

                    /**
                     * Si la placa no es I2C no hacemos la inicialización de I2C.
                     * Ver la explicación sobre este extraño fenómeno en el apartado:
                     * `# El problema del sensor de luz A5 y la detección del tipo de placa` del README.md
                     */

                    if (!this.isI2C) {
                        /**
                         * La placa está lista, ya se sabe que es black
                         */
                        this.eventEmitter.emit('board-ready', 'black');
                        return;
                    }
                    this.initI2C(portPath);
                });

                this.board.on('close', () => {
                    console.log("echidnaboard: conexion lost");
                    // Solo emitir board-closed si NO fue por falta de Firmata
                    if (!this.firmataNotDetected) {
                        this.eventEmitter.emit('board-closed');
                    } else {
                        console.log("Close event skipped (caused by Firmata timeout)");
                        // Resetear el flag para futuras conexiones
                        this.firmataNotDetected = false;
                    }
                });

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
     * Inicializa la comunicación I2C con el acelerómetro LIS3DH.
     * @param {string} portPath - El path del puerto serie.
     */
    initI2C(portPath) {

        // Inicializa el I2C
        this.board.i2cConfig();

        let isResponseReceived = false;

        /**
         * Si el valor de A5 es bajo (poca luz en LDR) la función `this.board.i2cReadOnce` deja al 
         * sofware colgado. Este timeout espera un tiempo de 3 segundos. Si `isResponseReceived` es true
         * (se recibió respuesta) se desactiva el timeout, pero si es false (aún no se ha pasado por la 
         * linea `isResponseReceived = true se pone `this.isI2C` a false y se hace un cambio de puerto
         * (al mismo puerto), lo cual vuelve a realizar el proceso de apertura de puerto y creación de 
         * la conexión firmata. Esta vez, sin embargo, no se llamará a `this.initI2C`, pues ya no es 
         * necesario al conocer que la placa no es I2C, evitando la llamada a `this.board.i2cReadOnce` 
         * que deja la placa colgada hasta que A5 tiene un nivel alto (suficiente luz en la LDR).
         * 
         * Ver la explicación sobre este extraño fenómeno en el apartado:
         * `# El problema del sensor de luz A5 y la detección del tipo de placa` del README.md
         */
        const timeoutId = setTimeout(() => {
            if (!isResponseReceived) {
                console.error("Timeout: No se recibió respuesta del dispositivo I2C.");
                this.isI2C = false;
                this.boardBlockedDueToLowLevelInA5 = true;
                this.eventEmitter.emit('change-port', portPath);
            }
        }, 2000);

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
                this.eventEmitter.emit('board-ready', 'black-i2c');
            } else {
                console.log("No se detectó el LIS3DH en la dirección I2C:", LIS3DH_ADDRESS);
                this.isI2C = false;
                this.eventEmitter.emit('board-ready', 'black');
                this.board.systemReset();
            }
        });
    }

    // Función para cerrar el puero serie a voluntad. Se usa justo antes de
    // cambiar de puerto.
    /**
     * Cierra el puerto serie de la placa de forma controlada.
     */
    closeBoard() {
        if (this.serialport != null && !this.serialport.isOpen) {
            return;
        }
        this.serialport.close((err) => {
            if (err) {
                console.error('Error al cerrar el puerto serie:', err.message);
            } else {
                console.log('Puerto serie cerrado correctamente');
            }
        });
    }

}

exports.EchidnaBoard = { EchidnaBoard: ElectronBoardAdapter }
