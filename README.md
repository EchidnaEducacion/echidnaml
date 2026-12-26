# EchidnaML

[Abrir EchidnaML Web](https://echidna.es/echidnaml/) · [Descargar la última versión](https://github.com/EchidnaEducacion/echidnaml/releases/latest) · [Versiones anteriores](https://github.com/EchidnaEducacion/echidnaml-releases/releases)

## Edición web

Ejecuta `yarn build-web` para generar la PWA en `dist/web`. Puedes servir ese directorio sobre HTTPS en la raíz o bajo un subdirectorio. Chrome y Chromium permiten conectar una Echidna por USB desde el selector de puertos. Ambos editores se pueden usar también sin placa. Consulta la [arquitectura web, las pruebas y el procedimiento de validación física](ARQUITECTURA-WEB.md).

Para que los probadores abran una rama antes de fusionarla está la [web de pruebas](https://echidna.es/echidnaml-pruebas/). Consulta [cómo pedir una prueba](CI-CD-STRATEGY.md#probar-una-rama-antes-de-fusionarla).

## Edición de escritorio

La estrategia para convertir LML en una aplicación de escritorio es la siguiente:

1. Construir el paquete lml-editor (https://gitlab.com/lml-corp/lml-editor rama dev, usar node v14.21.3) 

2. Construir el paquete lml-scratch (https://gitlab.com/lml-corp/lml-scratch-gui, https://gitlab.com/lml-corp/lml-scratch-vm rama `echidnaml`, https://gitlab.com/lml-corp/lml-scratch-l10n rama main, usar node v14.21.3)

3. El archivo main.js de electron se encarga de abrir un servidor que escucha en el puerto 12653.

4. La aplicación electron se encargará de cargar en pantalla el editor de ML o de Scratch, según lo solicite el usuario.

# Requisitos de pantalla

La ventana principal de EchidnaML se dimensiona automáticamente al 90% del alto de la pantalla, con una relación de aspecto de 16:9 (ancho = alto × 1.78).

**Dimensiones mínimas de la ventana**: 1068×600 píxeles

**Resolución mínima recomendada**: 1280×720 (HD)

| Resolución pantalla | Alto ventana (90%) | Ancho ventana | Resultado |
|---------------------|-------------------|---------------|-----------|
| 1280×720 (HD)       | 648               | 1153          | Funciona EchidnaBlocks con scroll vertical |
| 1366×768            | 691               | 1230          | Funciona  |
| 1920×1080 (FHD)     | 972               | 1730          | Ideal     |

Con resoluciones menores a 1280×720, la ventana podría no caber completamente en la pantalla.

# Instalación para el desarrollo

Usar node v20.11.0 o superior (se ha probado hasta v22.17.0)

Se requiere un compilador de C/C++ para construir serialport para cada plataforma, y python para usar node-gyp. En linux se hace así:

```bash
sudo apt update
sudo apt install build-essential
sudo apt install python3
```

En MacOS hay que instalar XCode y python.

En Windows hay que instalar un compilador de C++ y python.

Clonar el proyecto:
```
# git clone git@gitlab.com:lml-corp/echidna/echidnaml.git
# cd echidnaml
# yarn
```

Y para ejecutar la aplicación:

```
# yarn start
```

## Problemas frecuentes al arrancar

### 1. Error de `chrome-sandbox` al ejecutar `yarn start` en Linux

Si aparece un error como este:

```text
FATAL:sandbox/linux/suid/client/setuid_sandbox_host.cc
The SUID sandbox helper binary was found, but is not configured correctly
```

el problema no está en la aplicación, sino en cómo Electron intenta arrancar Chromium en Linux dentro del entorno de desarrollo. El script `yarn start` de este proyecto ya aplica el arranque adecuado para desarrollo, así que si el error sigue apareciendo conviene revisar que se esté ejecutando el script del repositorio actualizado y no un comando `electron .` manual.

### 2. La placa se detecta pero no puede abrir `/dev/ttyUSB0`

Si en los logs aparece algo como:

```text
startingBoard in port /dev/ttyUSB0, the port has been found automatically.
Error al conectar con el puerto serie: Error: Permiso denegado, cannot open /dev/ttyUSB0
```

la detección automática del puerto está funcionando, pero Linux está denegando permisos sobre el dispositivo serie. En ese caso revisa la sección [Permisos de dialout en linux](#permisos-de-dialout-en-linux).

### 3. La placa aparece, pero Firmata no responde

Si la aplicación encuentra el puerto y, tras varios segundos, termina indicando que no hay Firmata, el flujo esperado es que se cierre la splash screen y la interfaz muestre el estado correspondiente para poder cargar el firmware.

Las trazas típicas son:

```text
Timeout: Firmata no responde. Es posible que no esté instalado en la placa.
Firmata not detected on connected board
```

En ese caso:

- la aplicación sí ha abierto el puerto serie
- la placa está conectada
- el firmware Firmata no está instalado o no responde correctamente

La solución es cargar `StandardFirmata` en la placa y volver a iniciar la aplicación.

### 4. Solucionar el conflicto con brltty

Ubuntu 22.04 y 24.04 traen instalado de serie un servicio para lectores de Braille llamado brltty. Este servicio "secuestra" el chip CH340 y evita que aparezca como un puerto serie `/dev/ttyUSB0`.
La solución es eliminarlo (si no usas un lector Braille):

```
sudo apt remove --purge brltty
```


## Pruebas (Testing)

La aplicación cuenta con una suite de pruebas unitarias e integradas utilizando **Vitest**.

### Ejecutar las pruebas

Para ejecutar todas las pruebas desde la terminal:

```bash
yarn test
```

### Ejecución de Pruebas

La suite de pruebas está organizada en tres niveles principales:

1. **Pruebas Unitarias** (Lógica de bajo nivel):
   ```bash
   yarn test:unit
   ```

2. **Pruebas de Integración** (Comunicación IPC y Hardware):
   ```bash
   yarn test:integration
   ```

3. **Pruebas End-to-End (E2E)** (Simulación de usuario real):

> [!IMPORTANT]
> Para que las pruebas E2E pasen correctamente, es necesario tener una **placa Echidna conectada** al equipo, ya que la aplicación realiza una búsqueda de hardware al inicio.

   ```bash
   yarn test:e2e
   ```

   Para ejecutar un test e2e específico:
   ```bash
   # Por archivo
   npx playwright test tests/e2e/help-window.test.js

   # Por nombre del test (usa -g para grep)
   npx playwright test -g "should open help window"
   ```

#### Otras opciones de pruebas:

- **Modo Observación (Watch mode)**: Para que las pruebas se ejecuten automáticamente al detectar cambios:
  ```bash
  yarn test:watch
  ```
- **Ejecutar todas las pruebas de Vitest** (Unitarias + Integración):
  ```bash
  yarn test
  ```
- **Interfaz Visual (Vitest UI)**:
  ```bash
  yarn test:ui
  ```
- **Informe de Cobertura**:
  ```bash
  yarn coverage
  ```

> [!NOTE]
> Todos los comandos de prueba anteriores (excepto `test:watch` y `test:ui`) están configurados para ejecutarse una sola vez y finalizar automáticamente.

Estas pruebas aseguran que tanto el proceso `main` de Electron como la `gui` funcionen correctamente y mantengan la calidad del código.

Estas pruebas utilizan Playwright para controlar la instancia de Electron y asegurar que los flujos críticos (como la integración con Scratch) funcionen correctamente.

Las pruebas están organizadas en el directorio `tests/`, divididas en pruebas de la `gui` y del proceso `main`.

Para abrir automáticamente las DevTools de Electron al arrancar, establece la variable de entorno antes de ejecutar:

```bash
OPEN_DEV_TOOLS=1 yarn start
```
Usa `OPEN_DEV_TOOLS=1|true|yes` para activarlo, cualquier otro valor lo desactiva.

Para configurar el tiempo de visualización de la splash screen (en milisegundos):

```bash
SPLASH_TIME=5000 yarn start
```
Si no se define, el valor por defecto es 4000ms (4 segundos).

Para configurar el tiempo de visualización de la modal de conexión exitosa de la placa (en milisegundos):

```bash
SUCCESS_CONECTION_MODAL_TIME=3000 yarn start
```
Si no se define, el valor por defecto es 2000ms (2 segundos). Esta modal muestra un mensaje de éxito cuando se detecta y conecta una placa Echidna, indicando el tipo de placa detectada (Echidna Black o Echidna Black I2C).

## Permisos de dialout en linux

Para que el software pueda acceder al puerto USB en linux, es necesario que el usuario que lo usa pertenezca al grupo `dialout`.

Si no es así, al arrancar con una placa conectada pueden aparecer trazas como estas:

```text
startingBoard in port /dev/ttyUSB0, the port has been found automatically.
board created in port /dev/ttyUSB0
EchidnaBoard is being initializing ...
init board in port /dev/ttyUSB0 and baudRate 57600
Error al conectar con el puerto serie: Error: Permiso denegado, cannot open /dev/ttyUSB0
Serialport error
```

En ese caso el problema no está en la splash screen ni en la detección automática del puerto. La aplicación sí encuentra la placa, pero Linux impide abrir `/dev/ttyUSB0` porque el usuario no tiene permisos sobre el dispositivo serie.

Para comprobarlo:

```bash
ls -l /dev/ttyUSB0
id
```

Lo normal es ver algo parecido a:

```text
crw-rw---- 1 root dialout ... /dev/ttyUSB0
```

Si el puerto pertenece al grupo `dialout` y tu usuario no aparece en ese grupo, añádelo así:

```bash
sudo usermod -aG dialout $USER
```

Después hay que cerrar sesión y volver a entrar. Como alternativa temporal, en la misma terminal puede usarse:

```bash
newgrp dialout
```

Si aun así no funciona, comprueba también que ningún otro proceso esté usando el puerto:

```bash
lsof /dev/ttyUSB0
```

## Borrado de cache de electron

Si se vuelve a hacer una construcción de los servicios (`lml-services`), es importante eliminar la cache de la aplicación borrando el directorio Cache de la aplicación electron.

En Windows:

`C:\Users\<user>\AppData\Roaming\<yourAppName>\Cache`

En Linux:

`/home/<user>/.config/<yourAppName>/Cache`

En OS X:

`/Users/<user>/Library/Application Support/<yourAppName>/Cache`

## Construcción de `lml-editor` y `lml-scracth`

El repositorio ya viene con una versión compilada de lml-editor y lml-scratch. Pero si fuese necesario se pueden reconstruir de la siguiente manera:

- Construir con node v20.11.10 y definir la variable de entorno:

```
export NODE_OPTIONS=--openssl-legacy-provider
```

```
# cd lml-services
# ./build-editor.sh
# ./build-scratch.sh
```

## Instalación en windows

Para compilar correctamente en Windows, tanto en desarrollo como para la construcción de los ejecutables, es muy importante instalar:

- python
- npm install -g node-gyp
- instalar visual studio express con carga de trabajo: desarrollo en c++ escritorio

# Construcción de los instalables

Los instalables se construirán con `electron-builder` (https://www.electron.build/).

Para construir ejecutables/instalables, hay que ejecutar los siguientes comandos desde

cada plataforma. Es decir, para construir los ejecutables de Linux, hay que lanzarlos desde una plataforma Linux, y lo mismo para los demás.

```bash
yarn dist
```

Para construir el paquete `deb` en Linux hay que instalar `binutils` y para construir el paquete rpm hay que instalar `rpm`.

En Linux se crea un directorio `dist` en cuyo interior se encuentra:

- Una aplicación autocontendida de tipo AppImage. Es muy útil para distribuirla, pues se trata de un solo archivo que puede ejecutarse directamente desde el navegador de archivos o desde una terminal.
- Un paquete debian
- Un directorio con el ejecutable y todas las dependencias necesarias para la ejecución de echidnalink.

# Construcción de los iconos

La construcción de los iconos en formatos ico y icsn se puede realizar a través de las herramientas `icotool` y `png2icns` de la siguiente manera:

- png a ico
```bash
icotool -c -o output.ico input.png
```

- png a icsn
```bash
png2icns echidna.icns echidna.png
```

# Desarrollo de la interface gráfica de usuario

En electron la interfaz gráfica de usuario (GUI) se ejecuta en un proceso renderer (ver [modelo de procesos de electron](https://www.electronjs.org/docs/latest/tutorial/process-model)). Este proceso no es más que un navegador Chromium que renderiza los ficheros html/css/javascript de la GUI. Para el desarrollo de la GUI de *echidnaml* hemos usado el framework [lit-dev](https://lit.dev/), es decir hemos integrado *lit* con *electron*. Para ello, hemos añadido al `package.json` del proyecto las dependencias necesarias para desarrollar una aplicación web con `lit-dev`.

Por eso hemos tenido que hacer un cambio en las tareas de construcción de la aplicación. Concretamente, en el `package.json` del proyecto hemos añadido las tareas `dev-gui` y `build-gui`. La primera sirve para lanzar un servidor web de desarrollo para visualizar la GUI con `lit-dev` y la segunda para construir el desplegable (transpilación) que será el código html/css/javascript que se renderizará en el proceso *renderer* de electron. Además, hemos modificado las tareas `start` y `dist` para que antes de lanzar `electron` se construya el código html/css/javascript de la GUI.


La aplicación web que constituye la GUI se aloja en el directorio `gui` y tiene la estructura propia de una aplicación `lit-dev`. Por eso, si queremos trabajar en el desarrollo de la GUI lanzaremos el servidor de desarrollo de `lit` (en realidad de `vite`):

```bash
yarn run dev-gui
```
Esta instrucción inicia el servidor de desarrollo de `vite`. 

Hemos añadido el fichero `vite.config.js` con el código necesario para que la raíz del proyecto `lit-dev` sea el directorio `gui`.

Por otro lado, cuando vayamos a trabajar en el proyecto principal lanzaremos la aplicación como siempre, es decir:

```bash
yarn start
```

Esto realiza una construcción previa de la GUI y, acto seguido, lanzará la aplicación de escritorio cargando la GUI compilada (transpilada) en el directorio `gui/dist`.

Finalmente para construir la aplicación, desde el directorio raíz se hace:

```bash
yarn dist
```

# El problema del sensor de luz A5 y la detección del tipo de placa

Este es un problema bastante curioso que ha exigido una solución también curiosa.

Para saber si la placa que se conecta es de tipo `black-i2c` o `black` hay que realizar una configurar los pines A4 y A5 para que entiendan el protocolo I2C. Esto se hace con la linea:

```javascript
this.board.i2cConfig();
```

Y no hay problema. Una vez configurado se realiza una consulta sobre esos pines para saber si, realmente, hay algún dispositivo I2C o no hay nada. En el primer caso la placa es de tipo `black-i2c` y en el segundo es `black`. La consulta se hace mediante este trozo de código:

```javascript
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
```
Este código lee en la dirección `LIS3DH_ADDRESS` que es la dirección I2C del sensor LIS3DH. Si la placa es `black-i2c`, el valor recibido en data[0] debe ser `0x33`, que es el valor esperado en el registro `0x0F` para identificar correctamente el sensor LIS3DH. En caso contrario (data.length == 0 o el dato recibido no es `0x33`) no hay sensor LIS3DH en la dirección esperada y, por lo tanto, la placa es de tipo `black`.

Y ahora viene el problema curioso. Para que se pueda enviar datos al I2C, el valor de A5 debe ser `high`. Pero si la placa es `black` en A5 está el detector de luz. Y si hay poca luz el valor de A5 es `low`, con lo que no se puede enviar nunca la petición. En este caso, el código permanece bloqueado a la espera de que se resuelva la petición. Y no se resolverá hasta que haya suficiente luz en para que el valor de A5 suba hasta considerarse `high`. 

Una solución, por tanto, es mover la placa hacia un sitio donde haya luz o iluminarla. Pero claro, no es una solución muy elegante. Así que hay que pensar una solución un poco tricky que es la siguiente.

Se ha implementado un temporizador que a los 3 segundos hace `this.isI2C = false`. Este temporizador se elimina (`clearTimeout(timeoutId)`) si se recibe respuesta I2C, ya sea la esperada o no, lo importante es que se reciba respuesta. En ese caso el código del temporizador no se ejecuta. Pero si pasan 3 segundos y el temporizador sigue funcionando, es la placa está en un ambiente poco luminoso, A5 es `low` y la petición está bloqueada. Así que se trata de una placa `black` con poca luz. Por tanto hacemos `this.isI2C = false`. Por alguna razón que desconozco, en este caso, no basta con hacer  `this.board.systemReset()` para que el sofware funcione. Hay que hacer un reinicio completo, lo cual se consigue emitiendo el evento `this.eventEmitter.emit('change-port', portPath)`, el cual dispara una inicialización completa de la placa, por lo que se vuelve a ejecutar la función `init()`. Esto significa que, de nuevo, se volvería a suponer que la placa es `black-i2c` y se repetiría el ciclo, esto es, el temporizador terminaría ejecutándose y se terminaría en un bucle infinito. Para evitar esto se ha creado el atributo `boardBlockedDueToLowLevelInA5`, que incialmente es `false`, pero si se entra en el código del temporizador se pone a `true`. Entonces, en el reinicio de la placa, se comprueba el valor de este atributo y, si es `true` se vuelve a pone a `false` (para dejarlo preparado ante otro posible cambio de placa) y no se cambia el valor de `this.isI2C`, por lo que se mantiene a `false`. Entonces, cuando se crea el objeto `Firmata` ya no se llama a la función de inicialización de I2C `this.initI2C(portPath);`, puesto que ya no es necesario. De esta forma se rompe el bucle infinito y la tarjeta se inicia como si el I2C no existiera. Si hay un nuevo cambio de placa, se vuelve a repetir el proceso (llamada a función `init()`), pero como `boardBlockedDueToLowLevelInA5` se puso a `false`, se vuelve a asumir que `this.isI2C = true` y se vuelve a repetir el proceso.

Aclaración: El bloqueo provocado por la ausencia de luz no ocurre con la placa `black-i2c`, porque el sensor de luz está en A3. Obviamente, en la placa I2C, A4 y A5 están diseñados para comportarse como I2C, puesto que tienen un sensor I2C conectado :-).

# Traducciones

En el archivo `gui/lit-localize.json` se configura el sistema de traducción. Lo importante es el `targetLocales`, donde se especifica en un array los idiomas a los que se traducirá la aplicación.

Para construir los archivos xliff hay que colocarse en el directorio `gui` y ejecutar el comando:

```bash
../node_modules/.bin/lit-localize extract
```

Que genera la carpeta `gui/xliff` con los archivos de traducción. Se editan estos ficheros con las traducciones correspondientes. 

>Atención: La instrucción `../node_modules/.bin/lit-localize extract` vuelve a generar los ficheros xliff, por tanto si se habían editado se perderán las traducciones.

A continuación se generán los archivos javascript que usa la aplicación para traducir lanzando el comando:

```bash
../node_modules/.bin/lit-localize build 
```

Referencia: https://lit.dev/docs/localization/overview/

## Flujo de inicialización de la placa

El flujo de inicialización de la placa comienza cuando el DOM de la ventana principal de Electron está listo. En ese momento se llama a `startEchidnaLink(...)` y se inicia la detección del puerto y de la placa. A continuación se describe el proceso detallado:

1. **Inicio de la función `startEchidnaLink`:** Se llama a `echidnalink.startBoard(portPath)` para iniciar la placa en el puerto especificado o encontrar uno automáticamente si no se proporciona.

2. **Conexión de la placa:** Si la conexión es exitosa, se inicializa la placa llamando a `_board_.init(io, b.portPath);`.

3. **Registro de eventos:** Se registran eventos importantes como `serialport-error`, `board-closed`, `board-ready`, y `change-port` para manejar errores de conexión, desconexiones, y cambios de puerto.

4. **Manejo de errores:** Si ocurre un error de conexión, como por ejemplo falta de permisos sobre `/dev/ttyUSB0`, se emite `serialport-error`, se da por terminada la detección y la splash screen se cierra para que la aplicación continúe mostrando el estado correspondiente en la interfaz.

5. **Notificación de estado:** Una vez que la placa está lista, se envía una notificación al proceso renderer para actualizar el estado de la conexión.

Este flujo asegura que la placa se inicializa correctamente y que el sistema está preparado para manejar cualquier error o cambio de estado que pueda ocurrir durante la operación.
