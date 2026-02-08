# SilentPrint

A lightweight Electron system tray app for **Windows** that silently prints HTML documents via a localhost HTTP endpoint. Any web application can POST HTML to it and have it printed to the default system printer without showing a print dialog.

No Java, no browser extensions, no global browser flags. Just a tiny tray app.

## How It Works

```
[Any web app in Chrome/Edge/Firefox]
       |
       | POST http://localhost:9120/print  { html: "..." }
       |
[SilentPrint in system tray]
       |
       | Renders HTML -> prints silently to default printer
       |
[Printer output — no dialog]
```

1. SilentPrint runs as a system tray icon (no visible window)
2. It starts an HTTP server on `http://127.0.0.1:9120` (localhost only)
3. Web apps POST HTML to `/print` — the document prints silently
4. If SilentPrint isn't running, the web app can fall back to the normal browser print dialog

## Installation

> **Platform:** Windows only (x64)

### Option 1: Installer (recommended)

Run `SilentPrint Setup x.x.x.exe`.

- One-click install — installs to your user's AppData folder (no admin required)
- Adds a "SilentPrint" entry to the Start Menu
- Launches immediately after install
- Auto-starts with Windows on login

### Option 2: Portable

Run `SilentPrint.exe` from anywhere — no installation needed.

- Single file, no installation
- Double-click to run — appears in system tray

### First run

Windows SmartScreen may show a warning since the app is not code-signed. Click **"More info"** then **"Run anyway"**. This only happens once.

## Windows Startup

SilentPrint should run automatically when Windows starts so it's always ready for printing.

### If you used the installer

Auto-start is enabled by default. You can toggle it from the tray menu:

1. Right-click the SilentPrint tray icon
2. Check or uncheck **"Start with Windows"**

### If you used the portable version

To **add** SilentPrint to Windows startup:

1. Press `Win+R`, type `shell:startup`, press Enter — this opens the Startup folder
2. Right-click inside the folder > **New** > **Shortcut**
3. Browse to where you saved `SilentPrint.exe` and select it
4. Click **Next**, name it "SilentPrint", click **Finish**

To **remove** it from startup:

1. Press `Win+R`, type `shell:startup`, press Enter
2. Delete the "SilentPrint" shortcut

### Verifying startup status

You can also check via Windows settings:

1. Open **Task Manager** (`Ctrl+Shift+Esc`)
2. Go to the **Startup** tab (or **Startup apps** on Windows 11)
3. Look for "SilentPrint" — you can enable/disable it from there

## Uninstalling

### Installer version

1. Open **Windows Settings** > **Apps** > **Installed apps**
2. Search for "SilentPrint"
3. Click **Uninstall**

This removes the app, Start Menu shortcut, and startup entry.

### Portable version

1. Remove the startup shortcut if you created one (see above)
2. Right-click the tray icon > **Quit**
3. Delete the `SilentPrint.exe` file

## Tray Menu

Right-click the tray icon to access:

| Option | Description |
|--------|-------------|
| Status: Running | Confirms the service is active |
| Port: 9120 | The HTTP port being used |
| Start with Windows | Toggle auto-start on login |
| Quit | Stop the service and exit |

## API

### `GET /status`

Health check.

```json
{ "running": true, "version": "1.0.0" }
```

### `POST /print`

Silently prints an HTML document.

**Request body:**

```json
{
  "html": "<!DOCTYPE html><html>...</html>",
  "printer": "Optional printer name"
}
```

The `printer` field is optional. If omitted, prints to the default system printer.

**Success response:**

```json
{ "success": true }
```

**Error response:**

```json
{ "success": false, "error": "reason" }
```

### Example: printing from JavaScript

```js
await fetch('http://localhost:9120/print', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    html: '<html><body><h1>Hello World</h1></body></html>'
  })
});
```

## Project Structure

```
silent-print-service/
  src/
    main.js             # Tray icon + HTTP server + print handler
  assets/
    icon.png            # Tray icon (256x256)
    icon.ico            # Windows icon for installer/exe
  scripts/
    create-icon.js      # Generates the PNG icon
    create-ico.js       # Converts PNG to ICO format
  package.json
```

## Development

```bash
npm install
npm start
```

## Building

```bash
# Build both portable and installer (cleans dist/ first)
npm run build

# Build only the portable .exe
npm run build:portable

# Build only the installer
npm run build:installer

# Clean dist/ manually
npm run clean
```

### Build output

`npm run build` produces both files in the `dist/` folder:

| File | Size | Description |
|------|------|-------------|
| `SilentPrint.exe` | ~71 MB | Portable executable. Copy to any Windows machine and double-click. |
| `SilentPrint Setup 1.0.0.exe` | ~78 MB | NSIS installer. One-click install with Start Menu shortcut and auto-start. |

Both outputs bundle Electron and all dependencies — no runtime installation needed on the target machine.

## Deploying to Other Machines

1. Run `npm run build`
2. Copy files from `dist/` to the target machine (USB drive, network share, etc.):
   - **Installer:** `SilentPrint Setup 1.0.0.exe` — double-click to install, auto-starts on login
   - **Portable:** `SilentPrint.exe` — just run it, no install needed
3. No dependencies required on the target machine
