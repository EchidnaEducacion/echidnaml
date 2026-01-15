# Arquitectura de EchidnaML

EchidnaML es una aplicación de escritorio diseñada para integrar la programación visual (Scratch/EchidnaBlocks) y el aprendizaje automático (LearningML) con la placa robótica educativa **Echidna**, funcionando de manera totalmente offline.

## 🏗️ Visión General de la Arquitectura

La aplicación utiliza el modelo multiproceso de **Electron**, separando la lógica de bajo nivel y hardware del proceso de la interfaz de usuario.

```mermaid
graph TD
    subgraph "Proceso Principal (Node.js)"
        MP[main.js]
        WM[WindowManager]
        BM[BoardManager]
        FU[FirmataUploader]
        WS[Web Server :12653]
        WSS[WebSocket Server :12652]
    end

    subgraph "Proceso de Renderizado (UI)"
        GUI[EchidnaML GUI - Lit]
        subgraph "Iframes"
            EB[EchidnaBlocks - Scratch]
            LML[LearningML Editor]
        end
    end

    subgraph "Hardware"
        Board[Placa Echidna / Arduino]
    end

    MP <--> |IPC| GUI
    GUI <--> |PostMessage| EB
    GUI <--> |PostMessage| LML
    EB <--> |Socket.IO| WSS
    LML <--> |Socket.IO| WSS
    BM <--> |Firmata/Serie| Board
    WSS --- BM
    WS --- EB
    WS --- LML
```

---

## 🛠️ Componentes del Sistema

### 1. Proceso Principal (Main Process)
Se encarga de la gestión del sistema y el hardware. Recientemente refactorizado para ser modular:

*   **`main.js`**: Punto de entrada y orquestador.
*   **`WindowManager.js`**: Gestión de ventanas (Splash, Main, Help).
*   **`BoardManager.js`**: Detección y control de la placa vía puerto serie.
*   **`FirmataUploader.js`**: Flasheo automático de firmware mediante `avrdude`.
*   **`IpcHandlers.js`**: Puentes de comunicación con la UI.
*   **`state.js`**: Estado global compartido y constantes.

### 2. Proceso de Renderizado (Renderer Process)
Una aplicación moderna de una sola página (SPA) construida con:
*   **Lit Elements**: Web components para una UI rápida y reactiva.
*   **Vite**: Herramienta de construcción y empaquetado.
*   **Iframes**: Utilizados para embeber Scratch y LearningML, permitiendo su aislamiento y carga desde el servidor web interno.

### 3. Servidores Internos
La aplicación levanta dos servidores locales para evitar problemas de CORS y permitir el funcionamiento offline:
*   **Web Server (Puerto 12653)**: Sirve los archivos estáticos de los editores ubicados en `lml-services/`.
*   **WebSocket Server (Puerto 12652)**: Proporciona comunicación de baja latencia entre los bloques de programación y el hardware.

---

## 📡 Canales de Comunicación

| Canal | Origen | Destino | Propósito |
| :--- | :--- | :--- | :--- |
| **Electron IPC** | UI (GUI) | Main Process | Control de app (cerrar, cambiar puertos, idioma). |
| **Socket.IO** | Editores (Iframes) | Main Process | Telemetría y control de pines de la placa en tiempo real. |
| **PostMessage** | GUI (Padre) | Editores (Hijos) | Sincronización de configuraciones (cámara, idioma). |
| **SerialPort** | Main Process | Placa Física | Envío de comandos Firmata al microcontrolador. |

---

## 🔌 Abstracción de Hardware

EchidnaML soporta diferentes versiones de la placa Echidna de forma transparente:
1.  **Detección I2C**: Proba la presencia del acelerómetro LIS3DH para distinguir entre placas `black` (analógica) y `black-i2c` (digital).
2.  **Autoflasheo**: Si la placa no tiene Firmata, la aplicación ofrece instalarlo automáticamente para garantizar la compatibilidad.
3.  **Robustez**: Implementa timeouts específicos para manejar el "problema del sensor A5", evitando bloqueos durante la inicialización en condiciones de poca luz.

---

> [!TIP]
> Para más detalles sobre la comunicación entre componentes específicos, consulta [Comunicacion-componentes.md](file:///home/juanda/Proyectos/Echidna/desarrollo/echidnaml/Comunicacion-componentes.md).
