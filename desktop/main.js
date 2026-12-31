const { app, BrowserWindow, shell, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');

let mainWindow;
let updateCheckStarted = false;

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.allowDowngrade = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: true,
    backgroundColor: '#090b10',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const appHtml = path.join(process.resourcesPath, 'app', 'index.html');
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-fail-load', (_event, code, description, validatedURL) => {
    if (validatedURL.startsWith('file://')) {
      const message = 'DYNAWAVE could not load its bundled app files. Reinstall the latest Windows version.';
      mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
        '<!doctype html><html><body style="margin:0;background:#090b10;color:#fff;font:16px Arial;padding:40px">' +
        '<h1>DYNAWAVE could not start</h1><p>' + message + '</p><p style="color:#aeb6c9">Error ' +
        String(code) + ': ' + description + '</p></body></html>'
      ));
    }
  });

  mainWindow.loadFile(appHtml).catch((error) => {
    const message = 'DYNAWAVE could not find its bundled app files. Please reinstall the latest Windows version.';
    mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
      '<!doctype html><html><body style="margin:0;background:#090b10;color:#fff;font:16px Arial;padding:40px">' +
      '<h1>DYNAWAVE could not start</h1><p>' + message + '</p><pre style="color:#aeb6c9">' +
      String(error && error.message || error) + '</pre></body></html>'
    ));
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

autoUpdater.on('update-downloaded', () => {
  // Install silently when the user next exits DYNAWAVE.
  autoUpdater.quitAndInstall(false, true);
});

autoUpdater.on('error', (error) => {
  console.error('DYNAWAVE updater error:', error);
});

app.whenReady().then(() => {
  app.setAppUserModelId('com.dynawave.desktop');
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  if (process.platform === 'win32' && !app.isPackaged && !updateCheckStarted) {
    updateCheckStarted = true;
    console.log('DYNAWAVE updates are disabled in development mode.');
  } else if (process.platform === 'win32' && !updateCheckStarted) {
    updateCheckStarted = true;
    setTimeout(() => autoUpdater.checkForUpdates().catch((error) => {
      console.error('Could not check for DYNAWAVE updates:', error);
    }), 5000);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
