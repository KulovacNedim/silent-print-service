const { app, Tray, Menu, BrowserWindow, nativeImage } = require('electron');
const http = require('http');
const path = require('path');

const PORT = 9120;
const PRINT_TIMEOUT_MS = 15_000;

let tray = null;
let server = null;

// Prevent multiple instances
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

app.on('ready', () => {
  // Hide dock icon on macOS (no-op on Windows)
  if (app.dock) app.dock.hide();

  // Auto-start on login (only for installed app, not dev mode)
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: true });
  }

  createTray();
  startServer();
});

app.on('window-all-closed', (e) => {
  // Prevent app from quitting when print windows close
  e.preventDefault();
});

function createTray() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icon.png');
  // Fallback to a 16x16 empty image if icon not found
  let icon;
  try {
    icon = nativeImage.createFromPath(iconPath);
    if (icon.isEmpty()) throw new Error('empty');
  } catch {
    icon = nativeImage.createEmpty();
  }

  tray = new Tray(icon);
  tray.setToolTip('Silent Print Service');

  const updateMenu = () => {
    const loginSettings = app.getLoginItemSettings();
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Status: Running', enabled: false },
      { label: `Port: ${PORT}`, enabled: false },
      { type: 'separator' },
      {
        label: 'Start with Windows',
        type: 'checkbox',
        checked: loginSettings.openAtLogin,
        click: (item) => {
          app.setLoginItemSettings({ openAtLogin: item.checked });
        },
      },
      { type: 'separator' },
      { label: 'Quit', click: () => { stopServer(); app.quit(); } },
    ]);
    tray.setContextMenu(contextMenu);
  };
  updateMenu();
}

function startServer() {
  server = http.createServer(handleRequest);
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Silent print service listening on http://127.0.0.1:${PORT}`);
  });
  server.on('error', (err) => {
    console.error('Server error:', err.message);
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Is another instance running?`);
      app.quit();
    }
  });
}

function stopServer() {
  if (server) {
    server.close();
    server = null;
  }
}

function handleRequest(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/status') {
    sendJson(res, 200, { running: true, version: app.getVersion() });
    return;
  }

  if (req.method === 'POST' && req.url === '/print') {
    handlePrint(req, res);
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
}

function handlePrint(req, res) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', async () => {
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      sendJson(res, 400, { success: false, error: 'Invalid JSON' });
      return;
    }

    if (!parsed.html || typeof parsed.html !== 'string') {
      sendJson(res, 400, { success: false, error: 'Missing "html" field' });
      return;
    }

    try {
      await silentPrint(parsed.html, parsed.printer || undefined);
      sendJson(res, 200, { success: true });
    } catch (err) {
      sendJson(res, 500, { success: false, error: err.message });
    }
  });
}

function silentPrint(html, printerName) {
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      show: false,
      width: 794,   // ~210mm at 96dpi
      height: 1123,  // ~297mm at 96dpi
      webPreferences: {
        offscreen: true,
      },
    });

    let settled = false;
    const cleanup = () => {
      if (!win.isDestroyed()) win.close();
    };

    // Safety timeout to prevent zombie windows
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('Print timed out'));
      }
    }, PRINT_TIMEOUT_MS);

    win.webContents.on('did-finish-load', () => {
      const printOptions = {
        silent: true,
        printBackground: true,
        margins: { marginType: 'none' },
      };

      if (printerName) {
        printOptions.deviceName = printerName;
      }

      win.webContents.print(printOptions, (success, failureReason) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        cleanup();

        if (success) {
          resolve();
        } else {
          reject(new Error(failureReason || 'Print failed'));
        }
      });
    });

    // Load HTML as data URL
    const encoded = Buffer.from(html, 'utf-8').toString('base64');
    win.loadURL(`data:text/html;base64,${encoded}`);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}
