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

Los probadores abren las ramas de la edición web en <https://echidna.es/echidnaml-pruebas/>, sin instalar nada.

1. Escribir en la descripción de la PR el apartado `## Qué probar`, con pasos para alguien que no programa.
2. Poner a la PR la etiqueta `probar`. Aparece en la portada en unos minutos y se actualiza con cada cambio.
3. Quitar la etiqueta, cerrar la PR o fusionarla la retira.

El workflow **Web de pruebas** avisa al repositorio [echidnaml-pruebas](https://github.com/EchidnaEducacion/echidnaml-pruebas), que compila y publica. Allí se explica cómo funciona y qué hacer si falla. La web oficial sigue publicándose solo con las etiquetas `v*`. Las ramas de forks no se publican y las de escritorio se prueban con instaladores.

## Completar la transición

- Verificar los seis enlaces de descarga de la primera release nativa y la URL HTTPS indicada por el job de Pages. Comprobar EchidnaBlocks, LearningML, el manifiesto y la reapertura offline de ambos editores tras activar el service worker. El resto del contenido se descarga al usarlo.
- Actualizar el README con **Abrir EchidnaML Web** y **Descargar la última versión**. Conservar el enlace a [Versiones anteriores](https://github.com/EchidnaEducacion/echidnaml-releases/releases).
- Añadir en el repositorio histórico un aviso con el nuevo destino. Archivarlo como repositorio público, comprobar que sus descargas siguen accesibles y retirar `PACKAGE_TOKEN` y `PRIVATE_REPO_TOKEN` tras confirmar que ningún workflow restante los usa.
