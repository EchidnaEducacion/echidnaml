# Definir variables para los scripts o comandos
BUILD_SCRIPT_LINUX = ./scripts/build-linux.sh
BUILD_SCRIPT_WINDOWS = ./scripts/build-windows.sh
BUILD_SCRIPT_MACOS = ./scripts/build-macos.sh
CHANGELOG_SCRIPT = ./scripts/changelog.sh

# Tarea por defecto
all: help

# Tarea para construir en Linux
build-linux:
	@echo "🔨 Building for Linux..."
	@bash $(BUILD_SCRIPT_LINUX)

# Tarea para construir en Windows
build-windows:
	@echo "🔨 Building for Windows..."
	@bash $(BUILD_SCRIPT_WINDOWS)

# Tarea para construir en MacOS
build-macos:
	@echo "🔨 Building for MacOS..."
	@bash $(BUILD_SCRIPT_MACOS)

# Generar changelog entre dos commits
changelog:
	@if [ -z "$(FROM)" ] || [ -z "$(TO)" ]; then \
		echo "Uso: make changelog FROM=<commit_inicial> TO=<commit_final>"; \
		exit 1; \
	fi
	@bash $(CHANGELOG_SCRIPT) $(FROM) $(TO)

# Limpieza
clean:
	@echo "🧹 Cleaning up..."
	@rm -rf build/*

# Mostrar ayuda
help:
	@echo "Available tasks:"
	@echo "  make build-linux     - Build for Linux"
	@echo "  make build-windows   - Build for Windows"
	@echo "  make build-macos     - Build for MacOS"
	@echo "  make changelog FROM=<c1> TO=<c2> - Generate changelog between commits"
	@echo "  make clean           - Clean build artifacts"
	@echo "  make help            - Show this help message"
