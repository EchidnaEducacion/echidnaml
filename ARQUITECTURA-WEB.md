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

## Arquitectura resultante

```mermaid
flowchart LR
    GUI[Interfaz Lit]
    Scratch[EchidnaBlocks]
    LML[LearningML]
    Scratch <-->|BroadcastChannel| LML
    GUI --> Scratch
    GUI --> LML
    Scratch -->|Socket.IO en escritorio| Electron[ElectronBoardAdapter]
    Scratch -->|MessageChannel en web| Web[WebSerialBoardAdapter]
    Electron --> Commands[BoardCommands]
    Web --> Commands
    Electron --> Native[SerialPort y firmata-io]
    Web --> Client[FirmataClient y Web Serial]
    Native --> Board[Placa Echidna]
    Client --> Board
```

`BoardCommands` comparte el despacho de eventos Scratch, el mapa de pines y las conversiones de valores. Los adaptadores proporcionan la interfaz de placa que consumen esos manejadores. Electron conserva su detección. El cliente web incorpora la consulta de versión de Firmata, el servo con pin extendido y la reapertura del mismo puerto cuando falla la sonda I²C. Configura el LIS3DH a 100 Hz y recoge muestras con consultas secuenciales separadas por 20 ms, además de la latencia serie. Las entradas analógicas y digitales se reportan a la cadencia del firmware. La pérdida de la placa se detecta por el evento `disconnect` de Web Serial o por un error del flujo serie, y se notifica antes de cerrar el puerto, cuyo cierre se espera como máximo 2 s.

### Instalación de Firmata

Si la placa no contesta a Firmata, la interfaz ofrece instalarlo. `FirmwareUploader` abre el mismo puerto, reinicia la placa con DTR y RTS y habla con su cargador de arranque (STK500v1), primero a 115200 baudios y luego a 57600. Comprueba que el chip sea un ATmega328P, escribe el programa en páginas de 128 bytes y lo relee para verificarlo. Después `WebSerialBoardAdapter` se conecta con normalidad. El programa nunca llega a la zona del cargador, así que una instalación interrumpida se puede repetir. El firmware está en `gui/src/hardware/firmware`, forma parte de la primera descarga y funciona sin conexión.

La EchidnaWhite no está incluida porque usa otro cargador (AVR109). La aplicación de escritorio no instala Firmata.

### Comunicación con los editores

El padre transfiere un puerto de MessageChannel al iframe de Scratch. El iframe comprueba ventana emisora y origen. El puerto mantiene el orden de los mensajes y aísla los comandos de hardware de los mensajes de cámara y del BroadcastChannel de LearningML. Los nombres de eventos y los valores son los de escritorio. Al detectar otro tipo de placa Scratch actualiza sus bloques y reinicia el estado de los sensores dentro del proyecto abierto.

La compilación consume exactamente los editores versionados en `lml-services`. La adaptación de Scratch se aplica al artefacto web y falla si los puntos de integración dejan de coincidir. Para reducir la descarga, la compilación web omite las imágenes de LearningML que el editor no usa y hace que el tutorial de Scratch comparta con la ayuda los recursos idénticos. También omite las capturas de los tutoriales oficiales de Scratch, que el menú no abre, e ignora el parámetro `?tutorial=`. Falla si alguno de los archivos omitidos empieza a usarse. Al actualizar el editor o la VM hay que revisar `scripts/web/build.mjs` y ejecutar Playwright. LearningML utiliza rutas hash y MobileNet desde el mismo origen. La edición web elimina la analítica del editor y el kit de iconos remoto. La política de contenido restringe las conexiones de los editores a recursos locales.

## Compilación y distribución

```sh
yarn install --frozen-lockfile --ignore-scripts
yarn build-web
yarn playwright install chromium
yarn test:e2e:web
```

Publica el contenido de `dist/web` como archivos estáticos sobre HTTPS. Si lo sirves en una ruta como `/aula/echidnaml/`, mantén la barra final y sirve `index.html` como índice del directorio. La instalación se realiza desde el menú de Chrome o Chromium. La distribución ocupa unos 126 MiB en disco, pero la primera visita solo descarga lo necesario para abrir los dos editores, unos 11 MB. La biblioteca de Scratch, los modelos, los ejemplos y la ayuda se descargan al usarlos y quedan guardados.

El service worker identifica cada archivo guardado por su ruta y la huella de su contenido, que calcula `scripts/web/build.mjs`. Una versión nueva reutiliza los archivos que no cambian y se activa al cerrar las ventanas abiertas. Si durante una publicación el servidor entrega un archivo de otra versión, se usa sin guardarlo. Los archivos de arranque se definen en `startupPatterns`.

Sin conexión se abren los dos editores y funciona lo que ya se haya usado. Al pedir algo que no está guardado se muestra un aviso. Para trabajar sin internet con garantías hay que usar la edición de escritorio.

El workflow `EchidnaML Web` verifica la compilación, ejecuta las pruebas del navegador y empaqueta el artefacto estático. El workflow `EchidnaML Desktop` verifica la GUI, IPC y los flujos de escritorio. El workflow de releases publica los instaladores y despliega la PWA del mismo tag en GitHub Pages. Consulta [la estrategia de distribución](CI-CD-STRATEGY.md).

Para escritorio instala las dependencias con sus scripts y usa `yarn build-gui`, `yarn test`, `yarn test:e2e` y `yarn dist`.

## Validación física pendiente

1. En Chrome o Chromium, instalar desde un origen HTTPS con subdirectorio. Abrir ambos editores sin dispositivo y repetir en modo offline tras activar el service worker. Comprobar que aparece el aviso al abrir una biblioteca no usada antes.
2. Conectar una Echidna Black I²C con StandardFirmata. Seleccionarla desde el control de puertos y confirmar el tipo. Cargar `sb3Tests/EchidnaTestIN.sb3` y comprobar joystick, botones, luz, temperatura, micrófono, entradas MKMK y aceleración X, Y y Z.
3. Repetir con una Echidna Black analógica. Cubrir la LDR de A5 al conectar, verificar la reapertura automática y comprobar que la lectura de luz y el acelerómetro X/Y quedan operativos.
4. Ejecutar `sb3Tests/EchidnaTestOUT.sb3`. Verificar LEDs, GPIO, PWM, piezo y servos de posición y giro con el mismo montaje en ambas ediciones. Contrastar el zumbador y el PWM RGB mientras se usa un servo.
5. Con un proyecto abierto, desconectar el USB, volver a conectarlo y cambiar de tipo de placa. Verificar el estado, la recuperación de lecturas y que el proyecto sigue abierto. Probar también el permiso cancelado y la instalación de Firmata en una placa que no lo tenga (Test 11 de `TESTS-CONEXION.md`).
6. En escritorio repetir detección, cambio de puerto y proyectos. En Chromebook verificar que el administrador permite acceso a puertos serie USB.

## Resultado de la validación local

| Entorno | Resultado |
| --- | --- |
| Vitest | 29 pruebas superadas, incluido el puerto serie de prueba, la recuperación de A5, la pérdida de conexión y el flujo IPC de carga de firmware |
| Playwright en Chrome | Cuatro casos superados: modelo numérico sin peticiones externas, ejecución de un SB3 Echidna cargado desde disco, manifiesto y reapertura offline, y clasificación local de imagen con MobileNet |
| Playwright en Electron | Tres regresiones superadas: idioma, modelo numérico y modelo de texto |
| Manual de escritorio | La prueba del manual en `rea.echidna.es` falla en esta instalación tanto en la revisión original `f700da5` como en la rama web |

La detección de dispositivos de la prueba de escritorio no encontró ninguna placa. Quedan pendientes los ensayos físicos con ambas revisiones de Echidna y con Chromebook.
