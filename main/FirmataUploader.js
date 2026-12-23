'use strict';

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { SerialPort } = require('serialport');
const { state } = require('./state');
const { sendToRenderer } = require('./utils');
const { closeCurrentBoard, startEchidnaLink } = require('./BoardManager');

/**
 * Carga el firmware StandardFirmata en la placa Echidna usando avrdude.
 */
async function uploadFirmata() {
    console.log('========== Starting Firmata upload ==========');

    // Verificar que existe el archivo .hex
    const hexPath = path.join(__dirname, '..', 'firmata', 'StandardFirmata.hex');
    console.log(`Hex file path: ${hexPath}`);

    if (!fs.existsSync(hexPath)) {
        console.error(`ERROR: Hex file not found at ${hexPath}`);
        sendToRenderer('firmata-upload-error', 'Hex file not found');
        return;
    }

    // Verificar que hay un puerto disponible
    if (!state.activePort) {
        console.error('ERROR: No port available for upload');
        sendToRenderer('firmata-upload-error', 'No port available');
        return;
    }

    const portPath = state.activePort;
    console.log(`Port to flash: ${portPath}`);

    // Detectar sistema operativo
    const platform = process.platform; // 'win32', 'darwin', 'linux'
    let platformDir;
    let avrdudeExe;

    if (platform === 'win32') {
        platformDir = 'windows';
        avrdudeExe = 'avrdude.exe';
    } else if (platform === 'linux') {
        platformDir = 'linux';
        avrdudeExe = 'avrdude';
    } else if (platform === 'darwin') {
        console.error('ERROR: macOS not yet supported for Firmata upload');
        sendToRenderer('firmata-upload-error', 'macOS not yet supported');
        return;
    } else {
        console.error(`ERROR: Unsupported platform: ${platform}`);
        sendToRenderer('firmata-upload-error', `Unsupported platform: ${platform}`);
        return;
    }

    // Rutas a avrdude y su configuración en tools/
    const avrdudePath = path.join(__dirname, '..', 'tools', platformDir, avrdudeExe);
    const avrdudeConf = path.join(__dirname, '..', 'tools', 'avrdude.conf');

    if (!fs.existsSync(avrdudePath)) {
        console.error(`ERROR: avrdude not found at ${avrdudePath}`);
        sendToRenderer('firmata-upload-error', `avrdude not found for ${platform}`);
        return;
    }

    if (!fs.existsSync(avrdudeConf)) {
        console.error(`ERROR: avrdude.conf not found at ${avrdudeConf}`);
        sendToRenderer('firmata-upload-error', 'avrdude.conf not found');
        return;
    }

    try {
        // Cerrar la conexión actual con la placa
        console.log('Closing current board connection...');
        await closeCurrentBoard();

        // Esperar un momento para que el puerto se libere completamente
        console.log('Waiting for port to be released...');
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Hacer un reset de la placa para activar el bootloader
        console.log('Resetting board to enter bootloader...');

        let resetSuccess = false;
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                console.log(`Reset attempt ${attempt}/2...`);

                await new Promise((resolve) => {
                    const resetPort = new SerialPort({
                        path: portPath,
                        baudRate: 1200,
                        autoOpen: false
                    });

                    const timeoutId = setTimeout(() => {
                        try {
                            resetPort.close();
                        } catch (e) { }
                        resolve();
                    }, 3000);

                    resetPort.open((err) => {
                        if (err) {
                            clearTimeout(timeoutId);
                            console.log(`Reset port open error on attempt ${attempt}:`, err.message);
                            resolve();
                            return;
                        }

                        // Toggle DTR y RTS para forzar reset
                        resetPort.set({ dtr: true, rts: true }, () => {
                            setTimeout(() => {
                                resetPort.set({ dtr: false, rts: false }, () => {
                                    setTimeout(() => {
                                        resetPort.close((closeErr) => {
                                            clearTimeout(timeoutId);
                                            if (!closeErr) {
                                                console.log('Board reset completed successfully');
                                                resetSuccess = true;
                                            }
                                            resolve();
                                        });
                                    }, 250);
                                });
                            }, 250);
                        });
                    });
                });

                if (resetSuccess) break;

                // Esperar entre intentos
                if (attempt < 2) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                }
            } catch (resetErr) {
                console.log(`Reset attempt ${attempt} error:`, resetErr.message);
            }
        }

        // Esperar a que el bootloader esté listo (más tiempo si el reset fue exitoso)
        const bootloaderDelay = resetSuccess ? 1500 : 500;
        console.log(`Waiting ${bootloaderDelay}ms for bootloader to be ready...`);
        await new Promise(resolve => setTimeout(resolve, bootloaderDelay));

        // Intentar flashear con diferentes baudrates
        console.log('Starting flash process with avrdude...');

        // Intentar con diferentes baudrates (algunos clones usan 115200)
        const baudrates = [115200, 57600];
        let uploadSuccess = false;

        for (const baud of baudrates) {
            if (uploadSuccess) break;

            console.log(`Trying upload with baudrate: ${baud}...`);

            try {
                await new Promise((resolve, reject) => {
                    const args = [
                        `-C${avrdudeConf}`,
                        '-v',
                        '-patmega328p',
                        '-carduino',
                        `-P${portPath}`,
                        `-b${baud}`,
                        '-D',
                        `-Uflash:w:${hexPath}:i`
                    ];

                    console.log(`Executing: ${avrdudePath} ${args.join(' ')}`);

                    const avrdude = spawn(avrdudePath, args);

                    avrdude.stdout.on('data', (data) => {
                        console.log(`[avrdude] ${data.toString().trim()}`);
                    });

                    avrdude.stderr.on('data', (data) => {
                        console.log(`[avrdude] ${data.toString().trim()}`);
                    });

                    avrdude.on('close', (code) => {
                        if (code === 0) {
                            console.log(`✓ Flash completed successfully with baudrate ${baud}`);
                            uploadSuccess = true;
                            resolve();
                        } else {
                            console.log(`Upload failed with exit code ${code}, trying next...`);
                            reject(new Error(`Upload failed with exit code ${code}`));
                        }
                    });

                    avrdude.on('error', (err) => {
                        console.error('Failed to start avrdude:', err);
                        reject(err);
                    });
                });
            } catch (err) {
                console.log(`Baudrate ${baud} failed: ${err.message}`);
                if (baud === baudrates[baudrates.length - 1]) {
                    throw new Error('All baudrate attempts failed');
                }
                // Esperar un poco antes de intentar con el siguiente baudrate
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }

        console.log('========== Firmata upload SUCCESS ==========');
        sendToRenderer('firmata-upload-success');

        // Esperar un momento y reconectar
        await new Promise(resolve => setTimeout(resolve, 2000));
        console.log('Reconnecting to board...');
        await startEchidnaLink(portPath);

    } catch (error) {
        console.error('========== Firmata upload FAILED ==========');
        sendToRenderer('firmata-upload-error', error.message || 'Upload failed');

        // Intentar reconectar de todos modos
        try {
            await new Promise(resolve => setTimeout(resolve, 2000));
            await startEchidnaLink(portPath);
        } catch (reconnectError) {
            console.error('Reconnect error:', reconnectError);
        }
    }
}

module.exports = {
    uploadFirmata
};
