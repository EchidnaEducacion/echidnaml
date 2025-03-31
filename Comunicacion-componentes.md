# Comunicación entre Componentes

Este documento describe los componentes principales de la aplicación y cómo se comunican entre sí a través de eventos. Se distinguen los eventos de `socket.io`, los eventos entre los procesos `renderer` y `main` de Electron, los eventos de la placa representada por `main/EchidnaBoard.js`, y el servidor web creado en `main/startWebServer.js`.

## Componentes Principales

1. **EchidnaBoard.js**: Representa la placa Echidna y maneja la comunicación con ella a través de un puerto serie.
2. **main.js**: Controla el ciclo de vida de la aplicación y la creación de ventanas.
3. **preload.js**: Expone APIs seguras al proceso `renderer`.
4. **startWebServer.js**: Inicia un servidor HTTP para servir archivos estáticos.
5. **Componentes de GUI**: Incluyen botones, menús y otros elementos de la interfaz de usuario.

## Comunicación entre Componentes

### Eventos de `socket.io`

- **Conexión y Desconexión**: Los eventos `connection` y `disconnect` manejan la conexión y desconexión de clientes al servidor WebSocket.
- **Eventos Personalizados**: Se utilizan para enviar y recibir datos entre el cliente y el servidor, como `led`, `rgb`, `servo`, etc.

### Eventos entre Procesos `renderer` y `main` de Electron

- **ipcMain e ipcRenderer**: Se utilizan para la comunicación entre el proceso principal y los procesos de renderizado. Ejemplos incluyen `exit` para cerrar la aplicación y `change-port` para cambiar el puerto de la placa.
- **Eventos de Carga**: `ready-to-measure` se utiliza para notificar que el DOM está completamente cargado.

### Eventos de la Placa Echidna

- **Eventos de Estado**: `echidnalink-status` indica el estado de la conexión con la placa.
- **Eventos de Preparación**: `board-ready` indica que la placa está lista para su uso.
- **Eventos de Error**: `serialport-error` se emite cuando hay un error en la conexión serie.

### Servidor Web en `startWebServer.js`

- **Propósito**: Sirve archivos estáticos desde el directorio `lml-services`.
- **Uso en Iframes**: Las aplicaciones Scratch y LearningML se renderizan en iframes dentro del proceso `renderer`, utilizando el servidor web para cargar sus recursos.

## Flujo de Comunicación

1. **Inicio de la Aplicación**: `main.js` crea la ventana principal y configura el servidor web.
2. **Conexión de la Placa**: `EchidnaBoard.js` maneja la conexión a la placa y emite eventos de estado.
3. **Interacción del Usuario**: Los componentes de GUI envían eventos al proceso `main` para realizar acciones como cambiar de puerto o cerrar la aplicación.
4. **Actualización de la Interfaz**: Los eventos de estado de la placa actualizan la interfaz de usuario a través de los componentes de GUI.

Este esquema de comunicación asegura que los diferentes componentes de la aplicación trabajen juntos de manera coherente y eficiente.
