#!/bin/bash

# Uso: ./scripts/changelog.sh <commit_inicial> <commit_final>
# Ejemplo: ./scripts/changelog.sh abc123 def456

if [ $# -ne 2 ]; then
  echo "Uso: $0 <commit_inicial> <commit_final>"
  exit 1
fi

COMMIT_INICIAL=$1
COMMIT_FINAL=$2

echo "# Changelog"
echo
echo "Cambios entre \`$COMMIT_INICIAL\` y \`$COMMIT_FINAL\`"
echo

git --no-pager log --pretty=format:"- %s (%h) — %an, %ad" \
  --date=short \
  "$COMMIT_INICIAL..$COMMIT_FINAL"
