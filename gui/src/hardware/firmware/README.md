# StandardFirmata.hex

Programa que EchidnaML Web instala en las placas con ATmega328P a 16 MHz (EchidnaBlack2, EchidnaBlack, y EchidnaShield con Arduino UNO).

- **Origen:** `EchidnaBlack2C_StdFirm.hex`, de [EchidnaBlack2C_StdFirm](https://github.com/EchidnaEducacion/EchidnaBlack2C_StdFirm), revisión `8224c9f`. Ese archivo es un volcado completo de la memoria. Aquí solo está el programa (13 174 bytes), sin el cargador de arranque.
- **Licencia:** StandardFirmata forma parte de [Firmata para Arduino](https://github.com/firmata/arduino), con licencia LGPL 2.1 o posterior. Su código fuente está en ese repositorio.

## Cómo renovarlo

1. En el IDE de Arduino, elige la placa **Arduino Nano** (ATmega328P) y abre Archivo › Ejemplos › Firmata › StandardFirmata.
2. Usa Programa › Exportar binario compilado.
3. Copia aquí el archivo que **no** lleva `with_bootloader` en el nombre, como `StandardFirmata.hex`.
4. Ejecuta `yarn test`, que comprueba que no invade la zona del cargador, y pruébalo en una placa.
