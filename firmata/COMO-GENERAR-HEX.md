# Cómo generar StandardFirmata.hex para Arduino Nano

Para generar el archivo `StandardFirmata.hex` necesario para cargar Firmata en las placas Echidna:

## Usando Arduino IDE

1. Abrir Arduino IDE

2. Ir a: `Archivo → Ejemplos → Firmata → StandardFirmata`

3. Configurar la placa:
   - `Herramientas → Placa → Arduino AVR Boards → Arduino Nano`
   - `Herramientas → Procesador → ATmega328P (Old Bootloader)`

4. Habilitar salida verbose:
   - `Archivo → Preferencias`
   - Marcar "Mostrar salida verbose durante: ☑ compilación"

5. Compilar (NO subir):
   - Click en `Verificar/Compilar` (✓) o `Ctrl+R`

6. En la consola, buscar la línea con la ruta del .hex:
   ```
   /tmp/arduino_build_XXXXXX/StandardFirmata.ino.hex
   ```

7. Copiar ese archivo aquí:
   ```bash
   cp /tmp/arduino_build_XXXXXX/StandardFirmata.ino.hex ./StandardFirmata.hex
   ```

El archivo debe tener ~35-40 KB.
