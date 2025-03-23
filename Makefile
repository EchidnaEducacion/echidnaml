# Definir variables para los scripts o comandos
BUILD_SCRIPT_LINUX = ./scripts/build-linux.sh
BUILD_SCRIPT_WINDOWS = ./scripts/build-windows.sh
BUILD_SCRIPT_MACOS = ./scripts/build-macos.sh

# Tarea por defecto
all: build-linux build-windows build-macos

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
	@echo "  make clean           - Clean build artifacts"
	@echo "  make help            - Show this help message"
