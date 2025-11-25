# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

EchidnaML is an Electron-based desktop application that integrates LearningML (machine learning editor) and Scratch (block-based programming) to work offline with the Echidna educational robotics board. The application enables students to program the Echidna board using either visual programming (Scratch) or machine learning models (LearningML) without requiring internet connectivity.

## Architecture

### Multi-Process Electron Architecture

The application follows Electron's multi-process model:

- **Main Process** (`main/main.js`): Manages app lifecycle, windows, and hardware communication
- **Renderer Process** (`gui/`): Renders the user interface using Lit web components
- **Preload Script** (`main/preload.js`): Provides secure IPC bridge between main and renderer

### Core Components

1. **EchidnaBoard** (`main/EchidnaBoard.js`): Singleton class that manages serial communication with the Echidna board via Firmata protocol. Handles pin I/O, I2C sensors (accelerometer LIS3DH), LEDs, servos, and buzzer.

2. **EchidnaLink** (`main/EchidnaLink.js`): Manages board connection lifecycle, port detection, and reconnection logic.

3. **Web Server** (`main/startWebServer.js`): Serves static files from `lml-services/` on port 12653 to load LearningML and Scratch editors in iframes.

4. **GUI** (`gui/src/components/`): Lit-based web components for the home screen, app cards, modals, status indicators, and CRT-style animations.

### LML Services Architecture

The `lml-services/` directory contains pre-built distributions of:

- **editor/**: LearningML Angular application (built from `echidna-lml-editor` repo)
- **scratch/**: Scratch GUI+VM (built from `echidna-scratch-gui`, `echidna-scratch-vm`, `echidna-scratch-l10n` repos)

These are served via the internal HTTP server and loaded into iframes within the Electron renderer process.

### Inter-Process Communication

Communication flows through multiple channels:

1. **Electron IPC** (main ↔ renderer): Events like `exit`, `change-port`, `ready-to-measure`, `echidnalink-status`
2. **Socket.IO** (board ↔ iframes): Real-time events for LED control, servo movement, sensor readings
3. **EchidnaBoard EventEmitter**: Internal events like `board-ready`, `serialport-error`, `board-closed`, `change-port`
4. **PostMessage** (renderer ↔ iframes): Cross-origin communication with Scratch/LearningML apps

## Common Development Commands

### Development & Running

```bash
# Install dependencies (requires Node v20.11.0+, C++ compiler, Python)
npm install
# or
yarn

# Start development (builds GUI and launches Electron)
npm start
# or
yarn start

# Start with DevTools automatically opened
OPEN_DEV_TOOLS=1 yarn start

# Develop GUI only (Vite dev server with hot reload)
npm run dev-gui
# or
yarn run dev-gui

# Build GUI for production
npm run build-gui
# or
yarn run build-gui
```

### Building Distributables

```bash
# Build for current platform (Linux/Windows/macOS)
yarn dist

# Platform-specific builds (using Makefile)
make build-linux
make build-windows
make build-macos
```

**Important**: Distributables must be built on their target platform (build Linux packages on Linux, etc.).

### Rebuilding LML Services

The repository includes pre-built LML services. To rebuild them (requires Node v20.11.10):

```bash
cd lml-services

# Set legacy OpenSSL provider
export NODE_OPTIONS=--openssl-legacy-provider

# Build LearningML editor
./build-editor.sh

# Build Scratch
./build-scratch.sh
```

**Cache clearing**: After rebuilding services, delete the Electron cache:
- Linux: `~/.config/echidnaml/Cache`
- Windows: `C:\Users\<user>\AppData\Roaming\echidnaml\Cache`
- macOS: `~/Library/Application Support/echidnaml/Cache`

### Translations

The GUI uses `@lit/localize` for internationalization. Translation files are in `gui/xliff/`.

```bash
cd gui

# Extract translatable strings to XLIFF files
../node_modules/.bin/lit-localize extract

# Build JavaScript locale files after editing XLIFF
../node_modules/.bin/lit-localize build
```

**Warning**: Running `extract` regenerates XLIFF files, losing manual translations. Edit XLIFF files carefully.

Supported locales are configured in `gui/lit-localize.json` under `targetLocales`.

## Key Implementation Details

### Board Type Detection (I2C)

The board auto-detects whether it's a `black-i2c` (with LIS3DH accelerometer on A4/A5) or `black` (with light sensor on A5) variant. This is handled in `EchidnaBoard.js` via `initI2C()`.

**The A5 Light Sensor Problem**: When probing I2C on a `black` board, if A5 (light sensor) reads LOW due to darkness, I2C communication blocks indefinitely. The solution uses a 3-second timeout to assume `black` board and trigger a full board reset via `change-port` event. The `boardBlockedDueToLowLevelInA5` flag prevents infinite loops during reset.

See README.md section "El problema del sensor de luz A5 y la detección del tipo de placa" for full explanation.

### Port Configuration on Linux

Users must be in the `dialout` group to access USB serial ports:

```bash
sudo usermod -aG dialout $USER
# Restart required after adding
```

### Camera Selection

The app supports selecting video input devices (cameras) for use in LearningML. Selected camera is stored in localStorage and communicated to iframes via postMessage. Camera selection is handled by `camera-menu.js` component.

### GUI Development with Lit + Vite

The GUI is a Lit application built with Vite. The `vite.config.js` sets `root: 'gui'` to treat `gui/` as the web app root.

- **Development**: Run `yarn run dev-gui` to start Vite dev server with hot reload
- **Production**: Run `yarn run build-gui` to transpile into `gui/dist/` for Electron to load

The main GUI component is `<echidnaml-gui>` defined in `gui/src/components/gui.js`.

## Board Communication Protocol

The Echidna board uses the Firmata protocol over serial (SerialPort library). Key concepts:

- **Digital Pins**: D2-D13 (mapped in `DIGITAL_PINS`)
- **Analog Pins**: A0-A7 (mapped in `ANALOG_PINS`)
- **Special Components**:
  - RGB LED: D9 (red), D5 (green), D6 (blue)
  - Standard LEDs: D13 (red), D12 (yellow), D11 (green)
  - Piezo buzzer: D10
  - I2C accelerometer (LIS3DH): address 0x18, configured at 100Hz

The `EchidnaBoard` class extends Firmata functionality with custom methods for RGB control, servo movement, sensor reading, and I2C accelerometer data parsing.

## Important Files

- `main/main.js`: Application entry point, window management, IPC handlers
- `main/EchidnaBoard.js`: Board hardware abstraction and Firmata protocol
- `main/EchidnaLink.js`: Board connection and lifecycle management
- `gui/src/components/gui.js`: Main GUI component and app state
- `package.json`: Build scripts and dependencies
- `Comunicacion-componentes.md`: Detailed component communication diagram

## Repository Structure

```
.
├── main/               # Electron main process
├── gui/                # Lit-based renderer UI
│   ├── src/
│   │   ├── components/ # Lit web components
│   │   └── assets/     # Images, styles
│   ├── xliff/          # Translation files
│   └── index.html      # Entry point
├── lml-services/       # Pre-built LearningML & Scratch
│   ├── editor/         # LearningML Angular app
│   ├── scratch/        # Scratch React app
│   └── build-*.sh      # Build scripts for services
├── images/             # App icons (ico, icns, png)
├── scripts/            # Build and utility scripts
└── dist/               # Electron build output (gitignored)
```

## Development Notes

- **Node Version**: Use Node v20.11.0+ for main app, v20.11.10+ for building lml-services
- **Platform Requirements**:
  - C++ compiler (build-essential on Linux, XCode on macOS, Visual Studio on Windows)
  - Python 3 (for node-gyp)
  - On Windows: `npm install -g node-gyp` and Visual Studio with C++ desktop workload
- **Git Branch**: Currently on `54-añadir-selector-de-cámara`
- **Port**: Web server runs on port 12653
- **Testing**: Test files are in `sb3Tests/`

## Makefile Tasks

```bash
make build-linux       # Build Linux distributables (AppImage, deb)
make build-windows     # Build Windows distributables (portable, msi)
make build-macos       # Build macOS distributables
make changelog FROM=<c1> TO=<c2>  # Generate changelog between commits
make clean             # Clean build artifacts
```
