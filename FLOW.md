# Flujo y Funcionamiento de EchidnaML

Este documento detalla el ciclo de vida de la aplicación, cómo se coordinan sus componentes y los mecanismos específicos de detección de hardware.

## 🚀 Flujo de Carga (Secuencia de Inicio)

La aplicación sigue un proceso de arranque en capas para asegurar que el hardware, el servidor web y la interfaz de usuario estén listos antes de permitir la interacción.

```mermaid
sequenceDiagram
    participant App as Electron App
    participant Splash as Splash Window
    participant Main as Main Window
    participant WS as Internal Web Server
    participant Board as Board Manager

    App->>App: app.whenReady()
    App->>Splash: createSplashWindow()
    App->>Main: createMainWindow(hidden)
    App->>WS: bootWebServerAndLoadUI()
    
    WS-->>Main: listening -> loadURL(gui/dist/index.html)
    Main->>Main: did-finish-load
    Main->>App: notify: ready-to-measure
    
    Note over Splash, Main: Timer 5s && ready-to-show
    Splash-->>Splash: close()
    Main-->>Main: show()
    
    Note over Main, Board: GUI Loaded
    App->>Board: startEchidnaLink(null)
    Board-->>Main: notify: board-searching
```

---

## 🔄 Interacción entre Componentes

La comunicación en EchidnaML es híbrida y utiliza diferentes protocolos según la naturaleza del mensaje.

```mermaid
graph LR
    subgraph "Renderer Process"
        GUI[GUI Principal - Lit]
        subgraph "Iframes"
            Blocks[EchidnaBlocks]
            LML[LearningML]
        end
    end

    subgraph "Main Process"
        IPC[IpcHandlers]
        WSS[Socket.IO Server]
        BM[BoardManager]
    end

    GUI <--> |Electron IPC| IPC
    GUI -. PostMessage .-> Blocks
    Blocks -. PostMessage .-> GUI
    GUI -. PostMessage .-> LML
    LML -. PostMessage .-> GUI
    
    Blocks <--> |Socket.IO| WSS
    LML <--> |Socket.IO| WSS
    
    WSS --- BM
    BM --- Hardware(Placa Echidna)

    style GUI fill:#f9f,stroke:#333
    style BM fill:#bbf,stroke:#333
```

### Tipos de Comunicación:
1.  **Electron IPC**: Utilizado para eventos de gestión de la aplicación (cambio de puerto serie, cierre, cambio de idioma).
2.  **PostMessage**: El "puente" entre la UI de Electron y los Editores web dentro de los iframes. Se usa principalmente para sincronizar la configuración de la cámara y el idioma.
3.  **Socket.IO**: Es el canal crítico para el control de hardware. Los bloques de Scratch envían comandos de "encender LED" o "leer sensor" directamente al servidor WebSocket del proceso principal, que los traduce a comandos Firmata.

---

## 🔍 Flujo de Detección de Placas

La detección de la placa Echidna es dinámica y maneja fallos de hardware conocidos (como el bloqueo por baja luminosidad en el sensor A5).

```mermaid
flowchart TD
    Start[Inicio startEchidnaLink] --> Search[Buscar puertos por VID/PID 0043/7523]
    Search --> Found{¿Encontrado?}
    Found -- No --> NotifyFail[Notificar: Placa no encontrada]
    Found -- Sí --> Open[Abrir puerto y Handshake Firmata]
    
    Open --> Firmata{¿Responde?}
    Firmata -- No (10s) --> NotifyFirmata[Notificar: Firmata no instalado]
    Firmata -- Sí --> I2CProbe[Sondear I2C: LIS3DH 0x18]
    
    I2CProbe --> I2CWait{¿Respuesta en 2s?}
    I2CWait -- No --> BlackReset[Resetear como placa 'black' analógica]
    I2CWait -- Sí --> CheckID[Verificar ID 0x33]
    
    BlackReset --> ReadyBlack[Ready: black]
    CheckID -- Match --> ReadyI2C[Ready: black-i2c]
    CheckID -- No Match --> ReadyBlack
    
    ReadyBlack --> Emit[Emitir board-ready]
    ReadyI2C --> Emit
```

### Resolución de Conflictos (Sensor A5)
En las placas `black` (especialmente clones con chip CH340G), el uso del bus I2C puede entrar en conflicto con el sensor de luz conectado al pin A5 si la luminosidad es muy baja. 
1.  El sistema siempre intenta una lectura I2C primero.
2.  Si el bus se bloquea, el **timeout de 2 segundos** en `BoardManager.js` (u originalmente `EchidnaBoard.js`) dispara un reinicio del puerto.
3.  El sistema marca la placa internamente como "no-I2C" para la siguiente reconexión inmediata, evitando el bucle infinito.

---

> [!IMPORTANT]
> Todo este flujo ocurre localmente. La aplicación sirve los recursos estáticos desde `lml-services/` y gestiona los sockets en puertos locales (`12652` y `12653`), garantizando privacidad y funcionamiento sin internet.
