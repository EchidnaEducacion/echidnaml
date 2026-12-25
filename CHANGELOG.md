# Changelog
Todas las modificaciones importantes de este proyecto se documentarán en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto sigue [Semantic Versioning](https://semver.org/lang/es/).

## [Sin publicar]

### LearningML
- El modelo que reconoce imágenes (MobileNet) ocupa 6,4 MB en lugar de 16,9 MB, sin pérdida apreciable de aciertos. En la edición web se descarga la primera vez que se usan imágenes.

### EchidnaML Web
- Si la placa no tiene Firmata, se puede instalar desde el propio aviso, sin el IDE de Arduino. Sirve para EchidnaBlack2, EchidnaBlack y EchidnaShield con Arduino UNO (#137).

## [v1.6.4] - 2026-12-24

### Escritorio
- Corregido el mensaje «Electron se ha cerrado inesperadamente» que aparecía en macOS al salir. La aplicación espera ahora a que se cierre el puerto serie (#127).
- Si el puerto 12653 está ocupado, la aplicación explica el problema en un aviso. Antes abría una ventana vacía y se cerraba a los 5 segundos (#133).
- Eliminada la carga de Firmata, que estaba oculta y no se usaba. Para instalar Firmata se sigue usando el IDE de Arduino (#129).
- Los instaladores incluyen solo los archivos que necesita la aplicación (#132).

### Scratch
- Añadidos 221 sonidos que faltaban en la biblioteca. En escritorio, los 350 suenan también sin conexión (#123).

### EchidnaML Web
- La primera visita descarga unos 11 MB en lugar de unos 200 MB. El resto se descarga al usarlo y queda guardado (#120, #122).
- **Cambio de comportamiento:** sin conexión se abren los dos editores, pero solo funciona el contenido que ya se haya usado. Para trabajar siempre sin conexión, se recomienda la versión de escritorio (#122).
- Mejorada la detección de la desconexión de la placa (#119).
- Añadidos el favicon y la etiqueta «Beta» (#125).

### Distribución
- Separadas las cachés de los instaladores por imagen de runner (#116).

## [v1.6.3] - 2026-12-19

### EchidnaML Web
- Primera edición web instalable como PWA. Abre EchidnaBlocks directamente, integra LearningML y permite conectar una placa mediante Web Serial en Chrome y Chromium.
- El entrenamiento y la inferencia se ejecutan localmente. Ambos editores pueden abrirse sin conexión tras la primera carga completa.
- Los bloques que comparten un pin digital reciben su último valor medido al empezar a leerlo.

### Distribución
- Los tags de versión publican los seis instaladores de escritorio en este repositorio y despliegan la PWA del mismo commit en GitHub Pages (#115).
- Actualizado el enlace al manual oficial.

## [v1.6.2] - 2026-10-03

### Servidor interno
- Corregido el diálogo «A JavaScript error occurred in the main process» (`ERR_HTTP_HEADERS_SENT`) que aparecía al pulsar «Crear un bloque» en Scratch con la caché vacía. `node-static` escribía dos veces las cabeceras en respuestas parciales (206) y peticiones `HEAD`; se sustituye por `serve-static` + `finalhandler` y se añade un test del servidor (d67a236)

### Ejemplos de Scratch
- `09-Vumetro_media_sonido`: la media se calculaba mal (`suma = micrófono + mediaSonido`); ahora acumula `suma = suma + micrófono`. Actualizada también la imagen del tutorial «Micrófono - vúmetro» (#110) (c4cfa85)
- `LML-Modelo_imagen`: en la rama «amarillo» se devolvía a 90° el servo D4 en lugar del D8 (#111) (c4cfa85)
- `LML-Modelo_numeros`: el umbral de confianza era `0.7`, pero el bloque devuelve un porcentaje; ahora es `70` (#112) (c4cfa85)

### Testing E2E
- Los avisos de «Placa no encontrada» bloqueaban los clics y hacían fallar todos los tests sin placa; ahora se cierran automáticamente. `basic-flow` se omite con un aviso si no hay una placa Echidna conectada (5c378df)

## [v1.6.1] - 2026-09-24

### LearningML
- Corregido el error `Failed to compile fragment shader` (`getT1`) al entrenar modelos con ciertos números de ejemplos (17, 33, 49…, 257-273…), causado por un bug del `concat` del backend WebGL de TensorFlow.js. Los tensores de entrenamiento se construyen ahora con `tf.tensor2d` en lugar de `tf.stack` (echidna-lml-editor 9ad2433) (509a461)

## [v1.6.0] - 2026-05-11

### Estabilidad y distribución Linux
- Corrección del problema con la detección de la placa y la splash screen (87bf37d)
- Añadidas instrucciones para resolver el conflicto con `brltty` en Linux (1141272, 450bc3f)

### Testing E2E
- Estabilizada la suite Playwright E2E con utilidades compartidas y sincronización por estado observable (1c3e20b)

## v1.6.0-beta4 - 2026-02-27

- Si ya hay una instancia de echidnaml y se intenta abrir otra, se muestra un mensaje que advierte de que no se puede abrir porque ya hay una instancia ejecutándose (89121bf) 
- se añaden los fondos que no aparecían en la pantalla de selección de fondos (145d421) 

## [1.6.0-beta3] - 2026-02-05

### Modal de conexión exitosa
- Nueva ventana modal verde que indica cuando la placa Echidna ha sido detectada (d49b867) — 2026-02-05
  * Muestra mensaje de éxito y tipo de placa (Echidna Black o Echidna Black I2C)
  * Se cierra automáticamente tras el tiempo configurado
- Variable de entorno `SUCCESS_CONECTION_MODAL_TIME` para configurar duración (d49b867) — 2026-02-05
  * Valor por defecto: 2000ms (2 segundos)

### Menú de programas de test en Scratch
- Nueva sección "Programas Test" en menú Archivo de Scratch (d49b867) — 2026-02-05
  * Añadidos archivos `01-EchidnaTestIN.sb3` y `02-EchidnaTestOUT.sb3`
  * Traducciones en todos los idiomas soportados

### Mejoras en tests E2E
- Tests E2E más robustos con utilidades compartidas (512c967) — 2026-02-05
  * Nuevo archivo `test-utils.js` con funciones reutilizables
  * Setup global de Playwright para asegurar estado limpio
  * Todos los tests aseguran idioma español al inicio
- Test de cambio de idioma mejorado (512c967) — 2026-02-05
  * Usa `try/finally` para garantizar restauración del idioma
  * Soluciona problema donde otros tests fallaban por quedarse en inglés

### Homogeneización de nombres de ejemplos
- Nombres de ejemplos de LearningML y Scratch normalizados (81ffb6f, 2cbcd66) — 2026-02-03
  * Formato consistente: `LML-Modelo_texto`, `LML-Modelo_imagen`, `LML-Modelo_numeros`
  * Tests E2E adaptados a los nuevos nombres (1af03ca)

### Mejoras en la interfaz
- Reducción de márgenes del iframe (2d1eda5) — 2026-02-03
  * Disminuidos márgenes superiores e inferiores para aprovechar mejor el espacio
- Eliminación de notificaciones de Electron innecesarias (2d1eda5) — 2026-02-03

## [1.6.0-beta2] - 2026-01-22

### Pantalla de splash
- Se implementa pantalla de splash al iniciar la aplicación (9c8d785) — 2026-01-14
  * Nueva pantalla de bienvenida mientras se carga la aplicación
- Corrección de splash en Windows (ace31a5) — 2026-01-14
  * Soluciona problemas de compatibilidad en Windows
- El splash screen espera a que se cargue la placa (43323e5) — 2026-01-22
  * Mejora la experiencia de inicio mostrando el progreso de conexión

### Mejoras en la interfaz de usuario
- Mostrar versión en el título de la ventana (52fd632) — 2026-01-12
  * Facilita identificar la versión de la aplicación instalada
- Se deshabilita la mochila en Scratch (5b4ddc4) — 2026-01-14
  * Simplifica la interfaz eliminando funcionalidad no utilizada

### Extensiones y hardware
- Se añade extensión Echidna Devices (vacía) a Scratch (e79accf, 521d58e) — 2026-01-22
  * Preparación para futuros bloques de dispositivos Echidna
- Se añade A2 a la función digitalOutput y es tratado como pin digital (655cd51) — 2026-01-20
  * Expande las capacidades de salida digital del pin A2

### Testing
- Añadir testing E2E con Playwright (50cf615) — 2026-01-15
  * Infraestructura completa para pruebas end-to-end automatizadas
- Implementar tests unitarios e integración con inyección de dependencias (552b265, 9bc8c30) — 2026-01-15
  * Mejora la cobertura de tests del proceso principal
- Separar tests unitarios, integración y E2E (ed4b019) — 2026-01-15
  * Mejor organización de la suite de tests
- Tests E2E para modelos de imágenes (7f1baed) — 2026-01-19
  * Verifica funcionamiento de modelos de imágenes en LearningML
- Tests E2E para modelos de números (9a4de85) — 2026-01-19
  * Verifica funcionamiento de modelos numéricos en LearningML
- Tests E2E para modelos de texto (95108a7) — 2026-01-19
  * Verifica funcionamiento de modelos de texto en LearningML
- Tests E2E para probar ayuda y manual (9372713) — 2026-01-22
  * Verifica que el sistema de ayuda funcione correctamente
- Arreglo problema con idioma en tests E2E (584be6d) — 2026-01-22
  * Soluciona problemas de localización en las pruebas

### Arquitectura y refactorización
- Refactorizar main/main.js en arquitectura modular (3855bbd) — 2026-01-15
  * Mejora la mantenibilidad separando responsabilidades en módulos
- Añadir documentación ARQUITECTURA.md (3855bbd) — 2026-01-15
  * Documenta la nueva estructura modular del proyecto
- Refactorización de la GUI (c046fd0) — 2026-01-15
  * Mejora la organización de los componentes de la interfaz
- Se documenta el flujo e interacciones de componentes (36d017a) — 2026-01-15
  * Documentación técnica de la comunicación entre componentes

### Correcciones y mejoras
- Proteger configurePinAndRead contra race condition de pins no inicializados (4b5510d) — 2026-01-12
  * Evita errores cuando los pins aún no están configurados
- Actualizar mensaje de error de Firmata (f7b2410) — 2026-01-12
  * Mejora la claridad de los mensajes de error
- Corregir programa de ejemplo LML 6-2 modelo Texto.sb3 (95108a7) — 2026-01-19
  * Arregla el ejemplo de modelo de texto de LearningML
- Corregir bug de diálogo en electron-bridge (ab89337) — 2026-01-15
  * Soluciona problema con diálogos en el puente de Electron

### Gestión de repositorio
- Añadir coverage y gui/dist al .gitignore (c37d223) — 2026-01-15
  * Limpieza de archivos que no deben estar en el repositorio
- Añadir documentación de testing al README (ab89337) — 2026-01-15
  * Instrucciones para ejecutar las pruebas

## [1.6.0-beta1] - 2026-01-08

### Mejoras en la interfaz de usuario
- Se elimina la pantalla principal y se entra directamente en Scratch (438c9dc) — 2026-01-08
  * Mejora la experiencia de usuario eliminando una pantalla intermedia innecesaria
- Iconos de echidna hacia la derecha (f71d3c0) — 2026-01-07
  * Reorganización de iconos en la interfaz para mejor disposición visual
- Se evita que el usuario recargue el contenido del BrowserWindows con Ctrl+R o F5 (db50ddb) — 2026-01-06
  * Previene pérdida accidental de trabajo al deshabilitar atajos de recarga
- Se añade el menú home a LML (0180fd2) — 2026-01-06
  * Mejora la navegación en LearningML añadiendo opción para volver al inicio

### Sistema de ayuda
- Tutoriales de EchidnaML en EchidnaBlock como subconjunto del manual (578ea62) — 2026-01-07
  * Apartado de dispositivos con bloques que lo controlan y programas de ejemplo
- Ayuda como web estática que es un subconjunto del manual (4e1c5a8) — 2026-01-06
  * Realizada con eXeLearning 3.1 para mejor navegación offline

### Internacionalización
- Persistencia del lenguaje seleccionado entre reaperturas de la aplicación (8a2a96c) — 2026-01-06
  * El idioma elegido se mantiene al cerrar y volver a abrir la aplicación

### Cambios en contenido y recursos
- Se añaden los ejemplos del manual sobre LML como ficheros de datos (e4cb1f3) — 2026-01-06
  * Cargables desde el menú Archivos->ejemplos para facilitar el aprendizaje

### Correcciones y mejoras
- Deshabilitar caché de GPU para evitar conflictos de WebGL entre iframes (3b2ccfe) — 2026-01-08
  * Resuelve definitivamente el problema con los modelos de imágenes
- Se resuelve el problema con los modelos de imágenes que aparecía en ocasiones (73a5cd7) — 2026-01-08
  * Resuelto en el commit b9fdc1 de echidna-scratch-vm
- Corrige condición de carrera en configurePinAndRead (1dc8558) — 2025-12-18
  * Añade verificación de board.isReady para evitar errores de sincronización

## [1.5.0-beta3] - 2025-12-17

### Mejoras en la interfaz de usuario
- Oculta botón "Upload Firmata" por defecto, muestra solo con SHOW_BUTTON_FIRMATA=1 (bdab8c3) — 2025-12-17
  * Oculta el botón de subir firmata para evitar confusiones durante las pruebas
  * Se puede habilitar con variable de entorno SHOW_BUTTON_FIRMATA=1

### Sistema de ayuda
- Cambio URL del manual (859b6d2) — 2025-12-16
  * Actualiza la URL del manual de usuario

### Control de servo continuo
- Modifica servorun para clampear velocidad en lugar de rechazar valores fuera de rango (a5895a7) — 2025-12-16
  * Mejora la robustez permitiendo valores fuera de rango ajustándolos automáticamente

## [1.5.0-beta2] - 2025-12-11

### Actualización de herramientas de programación
- Actualización a avrdude 7.3 para Linux (bf440e7) — 2025-12-11
  * Actualiza el binario de avrdude a la versión 7.3 en herramientas Linux
- Actualización de configuración avrdude.conf para avrdude 7.3 (7b4d735) — 2025-12-11
  * Actualiza archivo de configuración con soporte para nuevos microcontroladores y mejoras

### Gestión de repositorio
- Eliminar referencias git+ssh del yarn.lock (3c254df) — 2025-12-10
  * Limpieza de referencias SSH en el archivo de dependencias para mejor compatibilidad

## [1.5.0-beta1] - 2025-12-10

### Sistema de carga de Firmata
- Añadir soporte multiplataforma para carga de Firmata (51613ab) — 2025-12-10
  * Soporte para carga de Firmata en Linux, Windows (falta macOS)
- Uso de avrdude para carga de Firmata (1dc8002) — 2025-12-10
  * Mejora la compatibilidad y reduce dependencias externas

### Detección y diagnóstico de placa
- Detectar y notificar cuando la placa no tiene Firmata instalado (df0d70b) — 2025-12-10
  * Informa al usuario cuando la placa está conectada pero sin firmware Firmata
- Refinar detección de placa en tres casos independientes (654c7e9) — 2025-12-10
  * Diferencia entre: placa no conectada, placa sin Firmata, y placa lista
- Actualizar indicador de estado para mostrar placa sin Firmata (aa99f7c) — 2025-12-10
  * Nuevo estado visual para diagnosticar problemas de firmware
- Diferenciar modal de Firmata no instalado del de placa desconectada (b767ede) — 2025-12-10
  * Mejora la claridad de los mensajes de error para el usuario

### Mejoras en la interfaz de usuario
- Mover indicador de placa y selector de puerto a pantalla de inicio (dba2eb0) — 2025-12-10
  * Reorganización de controles para mejor accesibilidad
- Añade animación al estado de búsqueda (ca88197) — 2025-12-10
  * Feedback visual durante la detección de la placa
- Corregir visualización de indicador 'searching' al inicio de la app (f57173b) — 2025-12-10
  * Soluciona problema de visualización en el arranque
- Alinear correctamente controles en pantalla de inicio (6c52475) — 2025-12-10
  * Mejora la disposición visual de los elementos de control
- Mostrar idioma seleccionado en el desplegable de idiomas (b722b07) — 2025-12-10
  * Indica visualmente el idioma activo en el selector
- Eliminar botones de pie de las tarjetas de aplicación (74a1c6a) — 2025-12-10
  * Simplificación de la interfaz de las tarjetas

### Arquitectura y componentes
- Reemplazar estados numéricos con estados semánticos en toda la app (77784d1) — 2025-12-10
  * Mejora la legibilidad y mantenibilidad del código de gestión de estados
- Eliminar componente echidnaml-connection-progress (5bf8233) — 2025-12-10
  * Limpieza de componentes obsoletos

### Internacionalización
- Completa traducciones de Firmata y placas (d4e06de) — 2025-12-10
  * Añade traducciones para nuevas funcionalidades de Firmata
- se construyen las traducciones (a0d2d03) — 2025-12-10
  * Actualización de archivos de localización

### Testing
- Añadir batería manual de tests para conexión de placa (f2351f2) — 2025-12-10
  * Documentación de casos de prueba para verificar la conexión

### Cambios en contenido y recursos
- nueva versión del ejemplo 02 Encender-apagarLED.sb3 (0041f25) — 2025-12-10
  * Actualización del programa de ejemplo para encender y apagar LED

## [1.5.0-alpha4] - 2025-12-05

### Mejoras en la interfaz de usuario
- Unificar botones de navegación y ajustar altura del indicador de estado (4ad5c5e) — 2025-12-05
  * Reemplaza dos botones separados (EchidnaBlocks y LearningML) por un solo botón que cambia dinámicamente
  * Ajusta la altura del indicador de estado de conexión para que coincida con los botones
- Corregir inicialización de scratchVisible en botón de navegación (a6d8df1) — 2025-12-05
  * Soluciona el problema donde al iniciar desde LearningML, el botón mostraba texto incorrecto
- Reemplazar componentes CRT por spinner de carga profesional (5214c8c) — 2025-12-05
  * Nuevo componente de carga con spinner circular, logo de Echidna y animaciones modernas
  * Elimina componentes CRT antiguos (static, caleido, waves, hypno, lissajous, echidnamola)
- unificar border-radius en elementos de la interfaz (5b24a65) — 2025-12-04

### Cambios en contenido y recursos
- se cambian los programas de ejemplos para que usen como objeto el Echidna y se traduce a todos los idiomas de Scrath (EchidnaBlocks) la cadena Ejemplos (4f6990a) — 2025-12-04
- faltaba subir los disfraces svg y wav (6e2fed4) — 2025-12-04
- objeto Echidna añadido a EchidnaBlocks y a galería de objetos. Icono de inicio Echidna añadido a EchidnaBlocks (e674656) — 2025-12-04
- cambio la imagen del gato (394e35a) — 2025-12-03

### Rebranding EchidnaScratch → EchidnaBlocks
- cambio de EchidnaScratch a EchidnaBlocks (5f136c1) — 2025-12-03
- cambio el nº de versión en package (5d37351) — 2025-12-04

### Sistema de ayuda
- Elimina header y botón cerrar de la ventana de ayuda (45fd15e) — 2025-12-03
- Ajusta estilo del botón de ayuda para que coincida con el de idioma (df422ab) — 2025-12-03
- Añade menú desplegable de ayuda con opciones Ayuda y Manual (62a70fa) — 2025-12-03

### Internacionalización
- Añadir traducción faltante en descripción de EchidnaBlocks (707d947) — 2025-12-05
  * Traducciones completadas en 9 idiomas: es, ca, gl, eu, it, de, el, pt, nl

### Limpieza de extensiones
- se elimina la extensión microbit (863388d) — 2025-12-03

### Gestión de repositorio
- meto de nuevo yarn.lock (8c8dfe1) — 2025-12-02
- saco locks del repo (312fb20) — 2025-12-02
- borro los lock (4e2a178) — 2025-12-02
- quito autor de CHANGELOG (8aa6818) — 2025-12-02

## [1.5.0-alpha3] - 2025-12-02

### Mejoras en servo continuo
- corrección anti-horario y conversión lineal entre velocidad de servo y ángulo (c3026f1) — 2025-12-02
- Valida parámetro direction en función servorun (85c7c61) — 2025-11-30

### Sistema de ayuda multiidioma
- cómo hacer enlaces internos en los markdown de ayuda (cd65a14) — 2025-12-01
- las rutas de las imágenes deben ser respectos del directorio images (74683db) — 2025-12-01
- se añade modo depuración a la ventana de ayuda (c5c67e4) — 2025-12-01
- Agrega ejemplos de hiperenlaces e imágenes en archivos de ayuda (8c0e673) — 2025-12-01
- Recarga contenido de ayuda cuando cambia el idioma (fc645f7) — 2025-12-01
- Implementa ayuda multiidioma con archivos help.<locale>.md (42578ad) — 2025-12-01
- La ventana de ayuda respeta el idioma seleccionado (fa6d293) — 2025-12-01
- Agrega traducciones completas para interfaz de ayuda y cámara (8370346) — 2025-12-01
- Abre ayuda en ventana separada de Electron con botón Close (4c84226) — 2025-12-01
- El botón Back de ayuda vuelve a la pantalla de origen (c3a3a24) — 2025-12-01
- Añade botón de ayuda y pantalla con documentación desde markdown (a355d55) — 2025-12-01

### Correcciones y mejoras
- evita colapsos de firmata en bucles por siempre (51cb68c) — 2025-12-01

### Infraestructura y CI/CD
- estrategia de construcción de instalables (6cfd81a) — 2025-11-27
- modificación del action para que dispare un trigger sobre el repo público (2efa0ac) — 2025-11-27

## [1.5.0-alpha2] - 2025-11-26

- traducciones MkMk (ccfea3f) — 2025-11-26
- Update LearningML confidence blocks to display percentages (630b1b7) — 2025-11-26
- v1.5.0-alpha2 en package.json (68984a0) — 2025-11-25
- Merge branch '54-añadir-selector-de-cámara' into develop (e9e631d) — 2025-11-25
- el selector de cámara solo se muestra cuando hay 2 o más cámaras disponibles (8023ccc) — 2025-11-25
- Merge pull request #78 from EchidnaEducacion/54-añadir-selector-de-cámara (e058966) — 2025-11-25
- se añade documentación CLAUDE.md para asistencia de Claude Code (f17c79f) — 2025-11-25
- se envía mensaje a los iframes para que almacenen la primera cámara que se detecte (40a4bcd) — 2025-11-24
- se abren las devtools a través de variable de entorno (5b3824a) — 2025-11-23
- soporte para seleccionar distintas cámaras desde learningml funcionando (0341948) — 2025-11-23
- soporte para seleccionar distintas cámaras desde scratch funcionando (9a96c35) — 2025-11-23
- se añade selector de cámara en la interfaz de la appTemplate, envía un evento con información sobre la cámara seleccionada, este debe ser recogido por Scratch y LearningML para que hagan uso de esa cámara (554bd79) — 2025-11-20

## [1.5.0-alpha1] - 2025-11-18

- acción para copiar los instalables en repo público (5c2e3a8) — 2025-11-18
- internacionalización de los mensajes de las ventanas modales de cambio de puerto y cambio de lenguaje (cc55a83) — 2025-11-18
- se añade ventana modal para que en el cambio de lenguaje no se pierda el programa de scratchç (5afd4d6) — 2025-11-18
- se añade A2 al servo en I2C y se modifican y refactorizan las funciones que controlan al servo y al servo continuo (aa5bfe7) — 2025-11-18
- se añade el pin a2 al servo de i2c (d9f2009) — 2025-11-17
- Añadida ventana modal de confirmación para el cambio de puerto (dab7dc5) — 2025-11-14
- creación de release cuando se etiqueta (c6458c7) — 2025-11-11
- se guardan como artefacto en github solo los paquetes deb, msi y dmg (c8b9203) — 2025-11-11
- construcción automática de los instalables (c97c1fc) — 2025-11-10

## [1.4.6] - 2025-11-06

- detección de cuando el puerto está ocupado (25177e4) — 2025-11-06
- cambio traducción (f572f70) — 2025-11-06
- se tiene en cuenta que el puerto esté ocupado 2 (82a22a4) — 2025-11-06
- se tiene en cuenta que el puerto esté ocupado (cbb4893) — 2025-11-06

## [v1.4.5] - 2025-11-05

- bloque servo continuo (21be0b7) — 2025-11-05

## [v1.4.4] - 2025-11-05

- cambio gato por echidna (b7c43c4) — 2025-11-05

## [v1.4.3] - 2025-11-04

- cambio texto botón MKMK (6c025ae) — 2025-11-04

## [v1.4.2] - 2025-11-04

- reorganización de los bloques según https://gitlab.com/lml-corp/echidna/echidnaml/-/issues/60 (fb74597) — 2025-11-04

## [1.4.1] - 2025-11-03

- feat(gui): ubicar selector de puertos junto al estado (330338d) — 2025-11-03
- Reemplaza comandos `npm` por `yarn` en documentación y script de build: (4d0ef6a) — 2025-10-20

## [1.4.0] - 2025-10-20
### Actualizaciones de librerías

- se actualiza serialport a 13.0.0 (f9d20e6) — 2025-10-20
- quito express, no es necesaria esta librería (132e9ac) — 2025-10-20
- Actualiza dependencia de Express a versión mayor: (839811f) — 2025-10-20
- Actualiza versión del proyecto y varias dependencias: (a1e48bf) — 2025-10-20
- Actualiza dependencias y configuración del proyecto: (aba4099) — 2025-10-20

## [1.3.1] - 2025-09-26
### Arreglo de saturación y sensibilidad del MKMK
- se añade el comando make changelog script para generar los changelogs (7f28ee0) — 2025-09-26
- versión de scratch con los console.logs deshabilitados para evitar el colapso de la interfaz de usuario (e0cbbfd) — 2025-09-26
- se sube a 350 el valor de umbral de los pines analógicos del MKMK (5858c16) — 2025-09-26
- Configura la ruta de `userData` incluyendo la versión de la app para evitar conflictos de caché en actualizaciones (9f7caac) — 2025-09-15
- package 1.3.1 (c4dc31d) — 2025-09-15
- Refactoriza la lógica de salida con confirmación y añade manejo al evento de cierre de ventana (7d4630b) — 2025-09-15

## [1.3.0] - 2025-09-10
### Traducciones de los mensajes de salida
- Se añaden traducciones a los mensajes mostrados al usuario.

## [969d44dc] - 2025-09-08
### Añade diálogo de confirmación al cerrar la aplicación desde el proceso principal
- Se importa el módulo `dialog` de Electron.
- Se modifica el manejador del evento `exit` para mostrar un cuadro de confirmación antes de salir.
- Solo se cierra la aplicación si el usuario confirma la acción.

## [7c2b3705] - 2025-09-08
### Restablece la configuración de RGB al obtener la instancia de EchidnaBoard
- Se asegura que la configuración de RGB se reinicie al crear una nueva instancia de la placa.

## [57046057] - 2025-09-08
### Refactoriza `main.js` para mejorar estructura y manejo de estado
- Reorganiza el código por secciones temáticas (configuración, estado, utilidades, UI, etc.).
- Encapsula el estado interno en un objeto `state`.
- Simplifica la lógica de cambio de puerto y conexión con la placa Echidna.
- Separa la lógica de eventos del board en una función `registerBoardEvents`.
- Mejora la gestión de ventanas (`createMainWindow`, `ensureErrorWindow`).
- Añade comentarios detallados y consistentes.
- Elimina código obsoleto o redundante.

---

## [1.2.3] - 2025-08-29
### 🛠️ Correcciones y mejoras
- Se mejoran los mensajes de notificación en inglés para errores de conexión y desconexión de la placa en `main.js`.
- Se actualizan los textos en lenguas cooficiales de algunos bloques de echidna-scratch

---

## [1.2.2] - 2025-08-29
### Cambios en los nombres de los bloques de Echidna-Scratch
- Se cambian los nombres de algunos bloques de echidna-scratch
- Se nombran correctamente los pines MKMK teniendo en cuenta el tipo de placa

---

## [1.2.1] - 2025-08-29
### ⚡ Cambios en documentación
- `README.md`:
  - Simplificados los requisitos de instalación:
    - Ahora se indica el uso de **Node.js v20.11.0** (antes `v20.11.0` a `v22.17.0`).
    - Eliminadas instrucciones específicas para instalación de compiladores y Python en Linux, macOS y Windows.
  - Actualizado el ejemplo de clonación del repositorio:
    - `git clone git@gitlab.com:lml-corp/echidnaml.git` (antes bajo `echidna/`).
  - Añadida nota: `npm install` puede dar errores con `serialport` y `electron`, solucionados con `npm rebuild`.
  - Unificada la nota sobre **borrado de caché de Electron** tras reconstrucción de servicios.
  - Mejorada la descripción de artefactos generados en Linux:
    - AppImage autocontenida.
    - Paquete debian.
    - Paquete rpm.
    - Directorio con ejecutable y dependencias.

### 🛠 Cambios en scripts de build
- `lml-services/build-lml.sh`:
  - Variable `VERSION_EDITOR` cambia de `develop` → `dev`.
  - Repositorio del editor actualizado: ahora `lml-editor` (antes `echidna-lml-editor`).
- `lml-services/build-scratch.sh`:
  - Variables `VERSION_SCRATCH_GUI` y `VERSION_SCRATCH_VM` cambian de `develop` → `dev`.
  - Repositorios actualizados (sin prefijo `echidna-`):
    - `lml-scratch-l10n`
    - `lml-scratch-vm`
    - `lml-scratch-gui`

### 🔧 Cambios en código (`main/EchidnaBoard.js`)
- Normalización de estilo en varios bloques (espacios, llaves y eventos).
- Mejora en la lectura de **temperatura**:
  - Sustitución de la fórmula diferenciada por un **coeficiente dependiente de I2C**.
  - Coeficiente: `0.1268` para I2C y `0.4884` en caso contrario.
  - Los valores se devuelven ahora con **una cifra decimal** (`toFixed(1)`).
- Ajustes menores en:
  - Emisión de eventos (`echidnalink-status`, `board-ready`).
  - Gestión de `pinMode`.
  - Cierre controlado de puertos (`closeBoard`).

### 📦 Cambios en dependencias
- `package-lock.json`:
  - Versión del proyecto actualizada de **1.2.0 → 1.1.9**.

---
