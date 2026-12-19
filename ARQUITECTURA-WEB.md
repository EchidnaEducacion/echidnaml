# EchidnaML Web

## Auditoría

| Repositorio | Rama examinada | Revisión |
| --- | --- | --- |
| echidnaml | main | f700da5 |
| echidna-firmata-test | main | 7e41902 |
| echidna-scratch-vm | develop | b98ffac8 |
| echidna-scratch-gui | develop | a4916174 |
| echidna-scratch-l10n | develop | 93da4669 |
| echidna-lml-editor | develop | 9ad2433 |

EchidnaML ya incluye las distribuciones compiladas de Scratch y LearningML. Vite compila la interfaz Lit, Electron ejecuta la interfaz y sirve las dos aplicaciones, y la VM abre Socket.IO en el puerto fijo 12652. LearningML usa una base absoluta y un archivo de configuración que apunta al servidor Electron, incluso para MobileNet. Los scripts de regeneración de los editores usan instalaciones enlazadas del fork de Scratch y Angular en modo producción. Las pruebas existentes cubren controladores y servidor con Vitest y flujos completos con Playwright y Electron.

| Función | Escritorio | Demostración Web Serial |
| --- | --- | --- |
| Arranque | SerialPort a 57600 y detección de Firmata con plazo de 10 s | Apertura a 57600, espera de arranque y reset, sin comprobar la versión |
| Entradas | ADC 0–1023, pulsadores 0/1 y MKMK booleano con umbral ADC 350 | Valores ADC y máscaras digitales sin el contrato de eventos |
| Temperatura | ADC × 0,4658, con desplazamiento de −50 °C en I²C. Cadena con dos decimales | Desplazamiento fijo y presentación de un decimal |
| Luz y aceleración analógica | LDR A5, aceleración X/Y A2/A3 con ajuste 0,013 × ADC − 4,941 | LDR A3 y acelerómetro I²C |
| LIS3DH | Dirección 0x18, identidad 0x33, ODR 100 Hz, lectura I²C continua. Resultado en g con dos decimales | Consultas I²C puntuales |
| Actuadores | LED, RGB, PWM verde, piezo, GPIO y servos de posición/continuos | LED, PWM y GPIO. Falta codificación de servo y pin extendido |
| A5 y desconexión | I²C dispone de 2 s para contestar, tras lo cual se reabre el puerto sin I²C | Timeout puntual, sin recuperación automática del puerto |

## Plan técnico

1. Extraer los manejadores de los bloques y el cliente validado de Firmata. Mantener el transporte y el cargador de firmware de Electron.
2. Implementar la interfaz de placa de Web Serial con los mismos manejadores, verificar detección, escrituras, lecturas y cierre mediante flujos serie de prueba.
3. Transportar eventos de hardware a través de un MessageChannel con un puerto dedicado a Scratch. Inicializarlo desde el iframe esperado y validar el origen y la ventana; conservar el canal existente de intercambio de modelos.
4. Generar los dos editores web a partir de los artefactos versionados, adaptar las rutas de compilación y verificar los flujos locales y el funcionamiento sin placa.
5. Generar la PWA relativa al directorio de instalación y validar ambas distribuciones. Probar manualmente los casos que requieren una placa.
