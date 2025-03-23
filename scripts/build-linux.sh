#!/bin/bash

# Salir inmediatamente si algún comando falla
set -e

# Leer el valor de la versión desde package.json
VERSION=$(cat package.json | jq -r '.version')

# Verificar que la versión se ha leído correctamente
if [[ -z "$VERSION" ]]; then
    echo "❌ Error: No se pudo leer el valor de 'version' en package.json"
    exit 1
fi

echo "🚀 Versión detectada: $VERSION"

if [ -d "dist" ]; then
    echo "🗑️ Borrando el directorio dist..."
    rm -rf "dist"
    echo "✅ Directorio borrado."
fi

# Ejecutar el comando de construcción
echo "🔨 Ejecutando npm run dist..."
npm run dist

# Verificar que los archivos generados existen
DEB_FILE="dist/echidnaml_${VERSION}_amd64.deb"
APPIMAGE_FILE="dist/EchidnaML-${VERSION}.AppImage"

if [[ ! -f "$DEB_FILE" || ! -f "$APPIMAGE_FILE" ]]; then
    echo "❌ Error: Archivos de compilación no encontrados."
    exit 1
fi

# Subir los archivos con SCP
echo "📤 Subiendo archivos a learningml.org..."
scp "$DEB_FILE" root@learningml.org:/learningml/pro/wordpress/code/echidnaml
scp "$APPIMAGE_FILE" root@learningml.org:/learningml/pro/wordpress/code/echidnaml

# Mostrar URLs de los archivos subidos
echo "✅ Archivos subidos correctamente:"
echo "➡️ https://web.learningml.org/echidnaml/echidnaml_${VERSION}_amd64.deb"
echo "➡️ https://web.learningml.org/echidnaml/EchidnaML-${VERSION}.AppImage"