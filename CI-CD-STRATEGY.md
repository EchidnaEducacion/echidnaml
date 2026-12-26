# Distribución de EchidnaML

Los pull requests y los cambios en `main` ejecutan los checks web y de escritorio. Las publicaciones se hacen desde etiquetas en este repositorio.

## Preparar el primer despliegue

1. Pages usa **GitHub Actions** y el entorno `github-pages` admite etiquetas `v*`. La URL HTTPS prevista por la configuración actual del dominio de la organización es `https://echidna.es/echidnaml/`.
2. Después de fusionar el workflow **EchidnaML Release**, ejecutarlo manualmente desde `main`. Revisar sus seis instaladores y el artefacto `echidnaml-web`. Una ejecución manual solo construye y comprueba los artefactos.
3. Preparar `v1.6.3` en `package.json`, fusionar el cambio y subir la etiqueta desde ese commit cuando se autorice la publicación.

## Publicar una versión

La etiqueta debe coincidir con la versión de `package.json`, incluido el sufijo de una preliminar. El workflow construye los dos DEB, el AppImage, los dos DMG y el MSI. También ejecuta las pruebas web y prepara la PWA del mismo commit. Cuando están los seis instaladores, publica la release y después despliega la PWA en GitHub Pages.

Para un error de Pages después de publicar los instaladores, usar **Re-run failed jobs** mientras esté disponible el artefacto de Pages. Si el artefacto ha caducado, volver a empaquetar el mismo commit y desplegar ese artefacto sin crear otra release.

## Probar una rama antes de fusionarla

Los probadores abren las versiones de la edición web que hay que probar en <https://echidna.es/echidnaml-pruebas/>, sin instalar nada ni saber programar.

### Pedir una prueba

1. Abrir la PR desde una rama de este repositorio y escribir en su descripción el apartado `## Qué probar`. Es lo que leen los probadores: pasos concretos y qué debería pasar.

   ```markdown
   ## Qué probar
   1. Conecta la placa y pulsa «Selecciona un puerto».
   2. Enciende el LED rojo desde EchidnaBlocks. Tiene que encenderse a la primera.
   ```

2. Poner a la PR la etiqueta `probar`. No es `resuelta-por-probar`, que no publica nada.
3. Esperar 2 o 3 minutos y comprobar que la versión aparece en la portada.
4. Avisar a los probadores: la web no envía mensajes. La dirección es siempre la misma.

### Probar lo que ya está en `main`

No hay que hacer nada más: la portada muestra **Próxima versión**, con lo que hay en `main` sin publicar. Sus instrucciones son los apartados `## Qué probar` de las PR fusionadas desde la última etiqueta `v*`. Los pasos se escriben una vez, en la PR, y sirven antes y después de fusionarla.

- Para añadir o corregir pasos después de fusionar, editar la descripción de la PR.
- Para que una PR deje de salir, borrar ese apartado o cambiarle el título.
- Si ninguna PR tiene pasos, **Próxima versión** no aparece.

### Durante la prueba

- Cada commit y cada cambio en la descripción actualizan la portada. Los probadores tienen que volver a entrar **desde la portada**, porque una pestaña abierta sigue en la versión anterior.
- **Contar un problema** abre un formulario con la versión ya escrita. Llega como issue con la etiqueta `beta tester`. Para enviarlo hace falta una cuenta de GitHub.
- Al quitar la etiqueta, cerrar la PR o fusionarla, la versión se retira. Si se ha fusionado, sus pasos pasan a **Próxima versión**.

### Si la versión no aparece

- **La PR tiene conflictos con `main`:** resolverlos. Mientras los haya, GitHub no avisa de los cambios.
- **La portada dice que no se ha podido preparar:** la rama no compila. El error está en [Actions de echidnaml-pruebas](https://github.com/EchidnaEducacion/echidnaml-pruebas/actions).
- **En otro caso:** abrir allí **Publicar la web de pruebas** y pulsar **Run workflow**.

### Límites

Solo sirve para la edición web; las ramas de escritorio se prueban con instaladores. Caben 6 versiones a la vez, contando la próxima, y las ramas de forks no se publican. La web oficial sigue publicándose solo con las etiquetas `v*`.

El workflow **Web de pruebas** avisa al repositorio [echidnaml-pruebas](https://github.com/EchidnaEducacion/echidnaml-pruebas), que compila y publica. Allí se explica cómo funciona por dentro.

## Completar la transición

- Verificar los seis enlaces de descarga de la primera release nativa y la URL HTTPS indicada por el job de Pages. Comprobar EchidnaBlocks, LearningML, el manifiesto y la reapertura offline de ambos editores tras activar el service worker. El resto del contenido se descarga al usarlo.
- Actualizar el README con **Abrir EchidnaML Web** y **Descargar la última versión**. Conservar el enlace a [Versiones anteriores](https://github.com/EchidnaEducacion/echidnaml-releases/releases).
- Añadir en el repositorio histórico un aviso con el nuevo destino. Archivarlo como repositorio público, comprobar que sus descargas siguen accesibles y retirar `PACKAGE_TOKEN` y `PRIVATE_REPO_TOKEN` tras confirmar que ningún workflow restante los usa.
