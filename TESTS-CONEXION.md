# Batería manual de test para casos de conexión de la placa

Este documento describe tests manuales para verificar el correcto funcionamiento de la detección y conexión de la placa Echidna en EchidnaML.

## Estados del indicador de estado

El indicador de estado puede mostrar los siguientes valores:

- **🟡 "searching..."** - Buscando placa (amarillo)
- **🟢 "black connected" / "black-i2c connected"** - Placa conectada (verde)
- **🔴 "not found"** - No se encuentra placa (rojo)
- **🔴 "disconnected"** - Placa desconectada (rojo)
- **🔴 "no Firmata"** - Placa sin Firmata instalado (rojo)

## Test 1: Inicio con placa conectada y Firmata instalado

**Condiciones iniciales:**
- Placa Echidna conectada al puerto USB
- Firmata instalado en la placa
- EchidnaML cerrado

**Pasos:**
1. Iniciar EchidnaML
2. Observar el indicador de estado

**Resultado esperado:**
- 1.1. El indicador muestra brevemente "searching..." (🟡)
- 1.2. El indicador cambia a "black connected" o "black-i2c connected" (🟢)
- 1.3. El selector de puerto muestra el puerto detectado (ej: "/dev/ttyUSB0" o "COM3")
- 1.4. NO aparece ninguna modal de error

**Resultado esperado (variante tipo de placa):**
- Si la placa tiene acelerómetro LIS3DH: muestra "black-i2c connected"
- Si la placa tiene sensor de luz en A5: muestra "black connected"

### Test 1.2: Desconectar placa conectada

**Condiciones iniciales:**
- Continuando desde Test 1
- Placa conectada y funcionando

**Pasos:**
1. Desconectar físicamente la placa del puerto USB
2. Observar el indicador de estado y las notificaciones

**Resultado esperado:**
- 2.1. El indicador cambia a "disconnected" (🔴)
- 2.2. Aparece una notificación del sistema: "Board Disconnected - The Echidna board has been disconnected"
- 2.3. Aparece una modal con el mensaje: "Attention! The board has been disconnected..."
- 2.4. El selector de puerto se vacía o muestra "Select a port"

### Test 1.3: Reconectar placa después de desconexión

**Condiciones iniciales:**
- Continuando desde Test 1.2
- Placa desconectada

**Pasos:**
1. Reconectar la placa al puerto USB
2. Esperar unos segundos
3. Observar el indicador de estado

**Resultado esperado:**
- 3.1. El indicador permanece en "disconnected" (🔴) - la reconexión automática NO ocurre
- 3.2. El selector de puerto muestra el puerto disponible
- 3.3. Para conectar, el usuario debe seleccionar manualmente el puerto desde el selector

### Test 1.4: Selección manual de puerto después de reconexión

**Condiciones iniciales:**
- Continuando desde Test 1.3
- Placa reconectada pero no auto-detectada

**Pasos:**
1. Hacer clic en el botón del selector de puerto
2. Seleccionar el puerto donde está conectada la placa
3. Confirmar el cambio en la modal (si aparece)
4. Observar el indicador de estado

**Resultado esperado:**
- 4.1. El indicador muestra brevemente "searching..." (🟡)
- 4.2. El indicador cambia a "black connected" o "black-i2c connected" (🟢)
- 4.3. La placa funciona correctamente

## Test 2: Inicio sin placa conectada

**Condiciones iniciales:**
- Ninguna placa Echidna conectada
- EchidnaML cerrado

**Pasos:**
1. Iniciar EchidnaML
2. Observar el indicador de estado y las notificaciones

**Resultado esperado:**
- 2.1. El indicador muestra brevemente "searching..." (🟡)
- 2.2. Después de ~10 segundos, el indicador cambia a "not found" (🔴)
- 2.3. Aparece una notificación del sistema: "Board Not Found - No Echidna board detected..."
- 2.4. Aparece una modal con el mensaje: "Board Not Found - No Echidna board detected on any USB port..."
- 2.5. El selector de puerto muestra "Select a port"

### Test 2.2: Conectar placa después de inicio sin placa

**Condiciones iniciales:**
- Continuando desde Test 2
- EchidnaML iniciado sin placa

**Pasos:**
1. Conectar la placa Echidna al puerto USB
2. Esperar unos segundos
3. Observar el indicador de estado

**Resultado esperado:**
- 2.2.1. El indicador permanece en "not found" (🔴) - la auto-detección NO ocurre
- 2.2.2. El selector de puerto muestra ahora el puerto disponible
- 2.2.3. El usuario debe seleccionar manualmente el puerto para conectar

### Test 2.3: Selección manual de puerto

**Condiciones iniciales:**
- Continuando desde Test 2.2
- Placa conectada pero no detectada

**Pasos:**
1. Hacer clic en el selector de puerto
2. Seleccionar el puerto de la placa
3. Observar el indicador de estado

**Resultado esperado:**
- 2.3.1. El indicador muestra brevemente "searching..." (🟡)
- 2.3.2. El indicador cambia a "black connected" o "black-i2c connected" (🟢)
- 2.3.3. La placa funciona correctamente

## Test 3: Inicio con placa sin Firmata

**Condiciones iniciales:**
- Placa Echidna conectada al puerto USB
- Firmata NO instalado en la placa (Arduino con sketch diferente o vacío)
- EchidnaML cerrado

**Pasos:**
1. Iniciar EchidnaML
2. Observar el indicador de estado y las notificaciones

**Resultado esperado:**
- 3.1. El indicador muestra "searching..." (🟡)
- 3.2. Después de ~10 segundos (timeout de Firmata), el indicador cambia a "no Firmata" (🔴)
- 3.3. Aparece una notificación del sistema: "Firmata Not Installed - The connected board does not have Firmata firmware installed..."
- 3.4. Aparece una modal con el mensaje: "Firmata Not Installed - The connected board does not have Firmata firmware installed. Firmata is required..."
- 3.5. NO aparece la notificación de "Board Disconnected" (se evita duplicación)
- 3.6. El selector de puerto muestra "Select a port"

### Test 3.2: Selección manual de puerto con placa sin Firmata

**Condiciones iniciales:**
- EchidnaML iniciado
- Placa sin Firmata conectada pero no seleccionada

**Pasos:**
1. Hacer clic en el selector de puerto
2. Seleccionar el puerto de la placa sin Firmata
3. Esperar ~10 segundos
4. Observar el indicador de estado

**Resultado esperado:**
- 3.2.1. El indicador muestra "searching..." (🟡)
- 3.2.2. Después de ~10 segundos, el indicador cambia a "no Firmata" (🔴)
- 3.2.3. Aparece la notificación y modal de Firmata no instalado
- 3.2.4. NO aparece notificación de desconexión

### Test 3.3: Instalar Firmata con el IDE de Arduino

**Condiciones iniciales:**
- Placa sin Firmata conectada
- Indicador muestra "no Firmata" (🔴)

**Pasos:**
1. Cargar StandardFirmata en la placa con el IDE de Arduino (Archivo → Ejemplos → Firmata → StandardFirmata), como explica la ayuda
2. Seleccionar manualmente el puerto de la placa en EchidnaML

**Resultado esperado:**
- 3.3.1. El indicador cambia a "connected" (🟢)
- 3.3.2. La placa funciona correctamente

## Test 4: Cambio de placa en uso

**Condiciones iniciales:**
- Placa A conectada y funcionando
- Indicador muestra "black connected" o "black-i2c connected" (🟢)
- EchidnaML en pantalla de inicio o app

**Pasos:**
1. Conectar Placa B a otro puerto USB (sin desconectar Placa A)
2. Hacer clic en el selector de puerto
3. Seleccionar el puerto de Placa B
4. Observar si aparece modal de advertencia

**Resultado esperado:**
- 4.1. Aparece una modal de advertencia: "You are about to change boards - Connecting another board will close EchidnaBlocks..."
- 4.2. Al confirmar, el indicador muestra "searching..." (🟡)
- 4.3. El indicador cambia a "connected" (🟢) con el nuevo tipo de placa
- 4.4. El selector muestra el nuevo puerto
- 4.5. Si estaba en EchidnaBlocks, se recarga la aplicación

### Test 4.2: Cancelar cambio de placa

**Condiciones iniciales:**
- Continuando desde Test 4, paso 3
- Modal de advertencia visible

**Pasos:**
1. Hacer clic en "cancel" en la modal
2. Observar el indicador de estado

**Resultado esperado:**
- 4.2.1. La modal se cierra
- 4.2.2. El indicador permanece mostrando la Placa A conectada (🟢)
- 4.2.3. El selector muestra el puerto de Placa A
- 4.2.4. No hay cambios en la conexión

## Test 5: Placa compartida con otra aplicación

**Condiciones iniciales:**
- Placa conectada al puerto USB
- Otra aplicación (ej: Arduino IDE) tiene el puerto serial abierto
- EchidnaML cerrado

**Pasos:**
1. Iniciar EchidnaML
2. Observar el indicador de estado y notificaciones

**Resultado esperado:**
- 5.1. El indicador muestra "searching..." (🟡)
- 5.2. Después de un tiempo, el indicador cambia a "not found" (🔴)
- 5.3. Aparece notificación: "Attention - Can't connect to the board. Possible causes: ... Another application is using the serial port..."
- 5.4. Aparece modal de "Board Not Found"

### Test 5.2: Liberar puerto y conectar

**Condiciones iniciales:**
- Continuando desde Test 5
- Puerto ocupado por otra aplicación

**Pasos:**
1. Cerrar la otra aplicación que está usando el puerto
2. Seleccionar manualmente el puerto desde el selector
3. Observar el indicador de estado

**Resultado esperado:**
- 5.2.1. El indicador muestra "searching..." (🟡)
- 5.2.2. El indicador cambia a "connected" (🟢)
- 5.2.3. La placa funciona correctamente

## Test 6: Placa black con sensor de luz A5 en oscuridad

**Condiciones iniciales:**
- Placa tipo "black" (NO black-i2c, sin acelerómetro LIS3DH)
- Sensor de luz A5 con nivel bajo (poca luz)
- EchidnaML cerrado

**Pasos:**
1. Cubrir el sensor de luz A5 para que esté en oscuridad
2. Iniciar EchidnaML
3. Observar el proceso de detección (puede tardar ~3-5 segundos más)
4. Observar el indicador de estado

**Resultado esperado:**
- 6.1. El indicador muestra "searching..." (🟡)
- 6.2. La detección puede tardar ~3-5 segundos adicionales debido al timeout de I2C
- 6.3. El indicador cambia a "black connected" (🟢) - detecta correctamente como "black"
- 6.4. La placa funciona correctamente
- 6.5. NO se queda bloqueado indefinidamente

**Nota:** Este test verifica el fix del problema descrito en README.md - "El problema del sensor de luz A5 y la detección del tipo de placa"

## Test 7: Múltiples placas conectadas simultáneamente

**Condiciones iniciales:**
- 2 o más placas Echidna conectadas en puertos USB diferentes
- Todas con Firmata instalado
- EchidnaML cerrado

**Pasos:**
1. Iniciar EchidnaML
2. Observar qué placa se conecta automáticamente
3. Verificar el selector de puertos

**Resultado esperado:**
- 7.1. El indicador muestra "searching..." (🟡)
- 7.2. Se conecta automáticamente a una de las placas (🟢)
- 7.3. El selector de puertos muestra TODOS los puertos disponibles
- 7.4. El usuario puede cambiar a otra placa desde el selector

### Test 7.2: Cambiar entre placas conectadas

**Condiciones iniciales:**
- Continuando desde Test 7
- Placa A conectada

**Pasos:**
1. Hacer clic en el selector de puertos
2. Seleccionar el puerto de Placa B
3. Confirmar en la modal de advertencia
4. Observar el cambio

**Resultado esperado:**
- 7.2.1. Aparece modal de advertencia de cambio de placa
- 7.2.2. Al confirmar, se desconecta de Placa A
- 7.2.3. Se conecta a Placa B (🟢)
- 7.2.4. El selector muestra el puerto de Placa B

## Test 8: Escenarios en diferentes pantallas

### Test 8.1: Conexión/desconexión en pantalla Home

**Condiciones iniciales:**
- EchidnaML en pantalla de inicio (home)
- Placa conectada (🟢)

**Pasos:**
1. Verificar que el indicador de estado es visible en la esquina superior derecha
2. Desconectar la placa
3. Observar que el indicador cambia a "disconnected" (🔴)
4. Verificar que la modal aparece correctamente

**Resultado esperado:**
- Todos los elementos funcionan correctamente en la pantalla home

### Test 8.2: Conexión/desconexión en pantalla de EchidnaBlocks

**Condiciones iniciales:**
- EchidnaML en pantalla de EchidnaBlocks (Scratch)
- Placa conectada (🟢)

**Pasos:**
1. Hacer clic en "Code with EchidnaBlocks"
2. Verificar que el indicador de estado es visible en la parte superior
3. Desconectar la placa
4. Observar el indicador y las notificaciones

**Resultado esperado:**
- 8.2.1. El indicador cambia a "disconnected" (🔴)
- 8.2.2. Aparece la modal de desconexión
- 8.2.3. Los bloques de Echidna dejan de funcionar
- 8.2.4. Se puede continuar programando pero sin hardware

### Test 8.3: Conexión/desconexión en pantalla de LearningML

**Condiciones iniciales:**
- EchidnaML en pantalla de LearningML
- Placa conectada (🟢)

**Pasos:**
1. Hacer clic en "Machine Learning Models"
2. Verificar que el indicador de estado es visible en la parte superior
3. Desconectar la placa
4. Observar el indicador y las notificaciones

**Resultado esperado:**
- 8.3.1. El indicador cambia a "disconnected" (🔴)
- 8.3.2. Aparece la modal de desconexión
- 8.3.3. Se puede continuar usando LearningML sin problemas

## Test 9: Persistencia de puerto seleccionado

### Test 9.1: Recordar puerto entre sesiones

**Condiciones iniciales:**
- EchidnaML abierto
- Placa conectada en puerto específico (ej: /dev/ttyUSB0)
- Conexión establecida (🟢)

**Pasos:**
1. Cerrar EchidnaML completamente
2. Mantener la placa conectada en el mismo puerto
3. Volver a iniciar EchidnaML
4. Observar el proceso de conexión

**Resultado esperado:**
- 9.1.1. EchidnaML intenta conectar automáticamente al último puerto usado
- 9.1.2. El indicador muestra "searching..." (🟡) y luego "connected" (🟢)
- 9.1.3. El selector muestra el puerto correcto

### Test 9.2: Puerto guardado no disponible

**Condiciones iniciales:**
- EchidnaML cerrado
- Última vez se conectó en /dev/ttyUSB0
- Placa ahora conectada en /dev/ttyUSB1 (puerto diferente)

**Pasos:**
1. Iniciar EchidnaML
2. Observar el proceso de conexión

**Resultado esperado:**
- 9.2.1. EchidnaML intenta el puerto guardado /dev/ttyUSB0
- 9.2.2. Al no encontrar la placa ahí, busca en otros puertos
- 9.2.3. Debería detectar automáticamente la placa en /dev/ttyUSB1
- 9.2.4. El indicador cambia a "connected" (🟢)

## Test 10: Casos extremos y errores

### Test 10.1: Desconexión durante detección I2C

**Condiciones iniciales:**
- Placa black-i2c conectada
- EchidnaML cerrado

**Pasos:**
1. Iniciar EchidnaML
2. Justo cuando aparece "searching..." (🟡), desconectar la placa
3. Observar el comportamiento

**Resultado esperado:**
- 10.1.1. El indicador eventualmente cambia a "not found" (🔴) o "disconnected" (🔴)
- 10.1.2. NO se queda bloqueado indefinidamente
- 10.1.3. Aparece notificación apropiada

### Test 10.2: Reconexión rápida (desconectar/conectar inmediatamente)

**Condiciones iniciales:**
- Placa conectada (🟢)

**Pasos:**
1. Desconectar la placa
2. Inmediatamente (< 1 segundo) volver a conectarla
3. Observar el comportamiento

**Resultado esperado:**
- 10.2.1. El indicador cambia a "disconnected" (🔴)
- 10.2.2. Aparece la notificación de desconexión
- 10.2.3. Para reconectar, hay que seleccionar manualmente el puerto

### Test 10.3: Placa con bootloader dañado

**Condiciones iniciales:**
- Placa con bootloader corrupto o no funcional
- EchidnaML cerrado

**Pasos:**
1. Conectar la placa dañada
2. Iniciar EchidnaML
3. Observar el comportamiento

**Resultado esperado:**
- 10.3.1. El indicador muestra "searching..." (🟡)
- 10.3.2. Después del timeout, cambia a "no Firmata" (🔴) o "not found" (🔴)
- 10.3.3. NO se bloquea la aplicación

## Test 11: Instalar Firmata desde EchidnaML Web

Solo en la edición web, con Chrome o Chromium. Repetir en Chromebook, Windows, macOS y Linux, y con una EchidnaBlack antigua.

**Condiciones iniciales:**
- Placa conectada con otro programa. Por ejemplo, el ejemplo Blink cargado con el IDE de Arduino
- IDE de Arduino cerrado

**Pasos:**
1. Abrir EchidnaML Web, pulsar "Select a port" y elegir la placa
2. Esperar unos 10 segundos al aviso "Firmata Not Installed"
3. Pulsar "Install Firmata"

**Resultado esperado:**
- 11.1. Antes de pulsar el botón, la placa conserva su programa
- 11.2. Se ve una barra de progreso y la ventana no se puede cerrar
- 11.3. Al terminar, el indicador cambia a "connected" (🟢) sin volver a elegir el puerto
- 11.4. Los bloques de Echidna funcionan (`sb3Tests/EchidnaTestIN.sb3` y `sb3Tests/EchidnaTestOUT.sb3`)

### Test 11.2: Desconectar la placa durante la instalación

**Pasos:**
1. Repetir el Test 11 y desconectar el cable a mitad de la barra
2. Volver a conectar la placa, cerrar el aviso y elegir su puerto
3. Instalar Firmata de nuevo

**Resultado esperado:**
- 11.2.1. Aparece el aviso de que no se ha podido instalar
- 11.2.2. La segunda instalación termina bien y la placa se conecta (🟢)

## Resumen de estados y transiciones

```
[not-found] ----(conectar placa)----> [searching] ----(Firmata OK)----> [connected]
                                                   |
                                                   ----(timeout 10s)----> [no-firmata]
                                                   |
                                                   ----(no detecta)----> [not-found]

[connected] ----(desconectar placa)----> [disconnected]

[disconnected] ----(seleccionar puerto)----> [searching] ----> [connected]

[no-firmata] ----(web: instalar Firmata desde el aviso)----> [searching] ----> [connected]

[no-firmata] ----(cargar Firmata con el IDE de Arduino y seleccionar puerto)----> [searching] ----> [connected]
```

## Checklist rápido

Para una verificación rápida, ejecutar estos tests mínimos:

- [ ] Test 1: Inicio con placa conectada → 🟢 connected
- [ ] Test 1.2: Desconectar placa → 🔴 disconnected + modal
- [ ] Test 2: Inicio sin placa → 🔴 not found + modal
- [ ] Test 3: Inicio con placa sin Firmata → 🔴 no Firmata + modal (sin duplicados)
- [ ] Test 4: Cambio de placa → modal de advertencia + cambio correcto
- [ ] Test 8: Funciona en todas las pantallas (home, blocks, lml)

## Notas para testers

1. **Tiempos de espera**: Los timeouts de detección son de ~10 segundos. Esperar pacientemente.

2. **Permisos en Linux**: Asegurarse de que el usuario está en el grupo `dialout`:
   ```bash
   sudo usermod -aG dialout $USER
   # Reiniciar sesión
   ```

3. **Puertos en diferentes sistemas**:
   - Linux: `/dev/ttyUSB0`, `/dev/ttyUSB1`, etc.
   - Windows: `COM3`, `COM4`, etc.
   - macOS: `/dev/cu.usbserial-*`

4. **Limpiar caché**: Si hay comportamientos extraños, borrar la caché de Electron:
   - Linux: `~/.config/echidnaml/Cache`
   - Windows: `C:\Users\<user>\AppData\Roaming\echidnaml\Cache`
   - macOS: `~/Library/Application Support/echidnaml/Cache`

5. **Verificar Firmata**: Para verificar si una placa tiene Firmata, abrir Arduino IDE Serial Monitor a 57600 baudios. Si hay Firmata instalado, verás datos binarios continuamente.
