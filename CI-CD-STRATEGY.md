# Estrategia de CI/CD: Builds en Repositorio Público

## 📋 Resumen

Este documento explica la estrategia de CI/CD implementada para optimizar los costos y el uso de recursos de GitHub Actions al construir los instalables de EchidnaML.

## 🎯 Problema

GitHub Actions tiene diferentes límites según el tipo de repositorio:

| Tipo de Repositorio | Minutos Incluidos | Costo |
|---------------------|-------------------|-------|
| **Privado** (Free) | 2,000 min/mes | Se cobra el exceso |
| **Público** | ♾️ Ilimitados | Gratis |

### Nuestro caso inicial

- **Repositorio**: `EchidnaEducacion/echidnaml` (privado)
- **Consumo por build completo**: ~119 minutos
  - Linux: 5 min × 1 = 5 minutos
  - Windows: 7 min × 2 = 14 minutos
  - macOS: 10 min × 10 = 100 minutos
- **Límite de builds mensuales**: ~16 builds antes de agotar la cuota
- **Almacenamiento de artifacts**: 500 MB (compartido entre todos los repos)

### Problemas identificados

1. ✗ Cuota de minutos limitada (2,000/mes)
2. ✗ Artifacts con retención de 90 días por defecto
3. ✗ Espacio de almacenamiento insuficiente
4. ✗ Costos adicionales al superar límites

## ✅ Solución Implementada

### Arquitectura de dos repositorios

```
┌─────────────────────────────────┐
│  echidnaml (PRIVADO)            │
│  - Código fuente                │
│  - Desarrollo                   │
│  - Issues & PRs                 │
│  - Tags de versiones            │
└──────────────┬──────────────────┘
               │ Trigger
               │ (tag push o manual)
               ▼
┌─────────────────────────────────┐
│  echidnaml-releases (PÚBLICO)   │
│  - Workflows de build           │
│  - Artifacts (instalables)      │
│  - GitHub Releases              │
│  - Minutos ilimitados ✓         │
└─────────────────────────────────┘
```

## 🔧 Implementación

### 1. Repositorio Privado (`echidnaml`)

**Propósito**: Mantener el código fuente privado y gestionar el desarrollo.

**Workflow simplificado** (`.github/workflows/trigger-build.yml`):

```yaml
name: Trigger Public Build
on:
  push:
    tags:
      - "*"

jobs:
  trigger-public-build:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger build in public repo
        run: |
          curl -X POST \
            -H "Accept: application/vnd.github+json" \
            -H "Authorization: Bearer ${{ secrets.PACKAGE_TOKEN }}" \
            https://api.github.com/repos/EchidnaEducacion/echidnaml-releases/dispatches \
            -d '{"event_type":"build-release","client_payload":{"tag":"${{ github.ref_name }}"}}'
```

**Configuración requerida**:
- Secret `PACKAGE_TOKEN`: Personal Access Token con scope `repo`

### 2. Repositorio Público (`echidnaml-releases`)

**Propósito**: Ejecutar los builds y publicar los instalables.

**Workflow principal** (`.github/workflows/build.yml`):

- Hace checkout del repositorio **privado** usando un token de acceso
- Construye los instalables para Linux, macOS y Windows
- Publica los artifacts en GitHub Releases
- Limpia artifacts antiguos automáticamente

**Configuración requerida**:
- Secret `PRIVATE_REPO_TOKEN`: Personal Access Token con scope `repo`

### 3. Tokens de Acceso

#### Token para acceso al repositorio privado

1. Ir a: https://github.com/settings/tokens
2. Generar nuevo token (classic)
3. Configuración:
   - **Nombre**: `echidnaml-builds-access`
   - **Expiración**: 90 días o sin expiración
   - **Scopes**: ✓ `repo` (acceso completo a repositorios)
4. Agregar como secret `PRIVATE_REPO_TOKEN` en el repo público

#### Token para disparar workflows

El mismo token `PACKAGE_TOKEN` que ya existe se usa para disparar el workflow público desde el privado.

## 📊 Beneficios

### Antes vs Después

| Aspecto | Antes (Privado) | Después (Público) |
|---------|----------------|-------------------|
| **Minutos/mes** | 2,000 | ♾️ Ilimitados |
| **Builds/mes** | ~16 | ♾️ Ilimitados |
| **Costo** | $0 (hasta límite) | $0 siempre |
| **Storage artifacts** | 500 MB | 500 MB |
| **Retención artifacts** | 90 días | 7 días (optimizado) |
| **Privacidad código** | ✓ Privado | ✓ Privado |

### Optimizaciones adicionales implementadas

1. **Retención reducida**: Artifacts se eliminan después de 7 días
2. **Compresión máxima**: `compression-level: 9`
3. **Caché de dependencias**: Reduce tiempo de build ~2-3 minutos
4. **Limpieza automática**: Job que elimina artifacts antiguos

## 🚀 Uso

### Trigger automático

Cuando se crea un tag en el repositorio privado:

```bash
cd echidnaml
git tag v1.2.3
git push origin v1.2.3
```

Esto automáticamente:
1. Dispara el workflow en el repo privado
2. El repo privado notifica al repo público
3. El repo público construye los instalables
4. Los instalables se publican en GitHub Releases

### Trigger manual

Desde GitHub Actions en el repo público:

1. Ir a: https://github.com/EchidnaEducacion/echidnaml-releases/actions
2. Seleccionar "Build Installers from Private Repo"
3. Click "Run workflow"
4. Ingresar el tag o branch a construir (ej: `main`, `v1.2.3`)

O desde la CLI:

```bash
gh workflow run build.yml \
  --repo EchidnaEducacion/echidnaml-releases \
  -f tag=v1.2.3
```

## 🔒 Seguridad

### ✅ Ventajas de seguridad

- El código fuente permanece **completamente privado**
- Solo los instalables compilados se publican
- Los tokens tienen alcance limitado (solo acceso a repos)
- Se puede revocar el acceso en cualquier momento

### ⚠️ Consideraciones

- **Los logs del workflow son públicos**: Los logs de GitHub Actions en el repo público son visibles para todos. Sin embargo, estos logs solo muestran el proceso de build, no el código fuente.
- **Dependencias visibles**: Las dependencias instaladas durante el build son visibles en los logs.
- **Tiempo de build visible**: El tiempo que toma cada paso es público.

### 🛡️ Buenas prácticas

1. **No incluir secrets en el código**: Usar GitHub Secrets para información sensible
2. **Revisar logs públicos**: Asegurarse de que no se filtren datos sensibles
3. **Rotar tokens**: Renovar los Personal Access Tokens periódicamente
4. **Limitar permisos**: Usar el mínimo scope necesario en los tokens

## 📈 Monitoreo

### Ver uso actual de artifacts

```bash
gh api repos/EchidnaEducacion/echidnaml-releases/actions/artifacts \
  --jq '{total: .total_count, size_mb: ([.artifacts[].size_in_bytes] | add / 1048576 | round)}'
```

### Ver artifacts individuales

```bash
gh api repos/EchidnaEducacion/echidnaml-releases/actions/artifacts \
  --jq '.artifacts[] | {name, size_mb: (.size_in_bytes/1048576|round), created: .created_at}'
```

### Limpiar artifacts manualmente

```bash
# Eliminar todos los artifacts más antiguos de 7 días
cutoff_date=$(date -u -d '7 days ago' +%Y-%m-%dT%H:%M:%SZ)
gh api repos/EchidnaEducacion/echidnaml-releases/actions/artifacts --paginate \
  --jq ".artifacts[] | select(.created_at < \"$cutoff_date\") | .id" \
  | xargs -I {} gh api repos/EchidnaEducacion/echidnaml-releases/actions/artifacts/{} -X DELETE
```

## 🔄 Mantenimiento

### Actualizar el workflow

Los workflows se gestionan en el repositorio público:
- Editar: `.github/workflows/build.yml` en `echidnaml-releases`
- Los cambios se aplican inmediatamente en el próximo build

### Renovar tokens

Los Personal Access Tokens tienen fecha de expiración:

1. Crear nuevo token en https://github.com/settings/tokens
2. Actualizar el secret en el repositorio correspondiente:
   - `PRIVATE_REPO_TOKEN` en el repo público
   - `PACKAGE_TOKEN` en el repo privado (si cambió)

### Troubleshooting

#### Error: "Resource not accessible by integration"

**Causa**: Falta el permiso `actions: write` en el job de limpieza.

**Solución**: Agregar en el workflow:

```yaml
permissions:
  actions: write
  contents: read
```

#### Error: "Bad credentials"

**Causa**: Token expirado o inválido.

**Solución**: Generar nuevo token y actualizar el secret.

#### Build no se dispara automáticamente

**Verificar**:
1. El secret `PACKAGE_TOKEN` existe en el repo privado
2. El token tiene scope `repo`
3. El workflow en el repo privado está habilitado

## 📚 Referencias

- [GitHub Actions Billing](https://docs.github.com/en/billing/managing-billing-for-github-actions/about-billing-for-github-actions)
- [GitHub Actions Minute Multipliers](https://docs.github.com/en/billing/managing-billing-for-github-actions/about-billing-for-github-actions#minute-multipliers)
- [Repository Dispatch Events](https://docs.github.com/en/rest/repos/repos#create-a-repository-dispatch-event)
- [Personal Access Tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/creating-a-personal-access-token)

## 📝 Changelog

### v1.0.0 - 2024-11-27

- ✅ Implementación inicial de builds en repositorio público
- ✅ Reducción de retención de artifacts a 7 días
- ✅ Agregado de caché para dependencias
- ✅ Job de limpieza automática de artifacts
- ✅ Trigger automático desde tags
- ✅ Compresión máxima de artifacts

---

**Última actualización**: 27 de noviembre de 2024  
**Mantenido por**: Equipo EchidnaEducación
