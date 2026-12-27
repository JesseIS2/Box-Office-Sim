import { app, BrowserWindow, ipcMain } from 'electron';
import { autoUpdater } from 'electron-updater';
import * as path from 'path';
import * as fs from 'fs';

const isDev = process.env.NODE_ENV === 'development';

function dataFilePath(key: string): string {
  const dir = path.join(app.getPath('userData'), 'save-data');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  // Keys are simple identifiers like "people" or "movies" - one JSON file each.
  const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(dir, `${safeKey}.json`);
}

ipcMain.handle('storage:save', (_event, key: string, data: unknown) => {
  fs.writeFileSync(dataFilePath(key), JSON.stringify(data, null, 2), 'utf-8');
  return true;
});

ipcMain.handle('app:getVersion', () => app.getVersion());

ipcMain.handle('storage:load', (_event, key: string) => {
  const file = dataFilePath(key);
  if (!fs.existsSync(file)) return null;
  const raw = fs.readFileSync(file, 'utf-8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    // A truncated/corrupt save file (e.g. from an unclean shutdown mid-write) must not
    // reject the renderer's load call - that leaves the UI stuck on its loading screen
    // forever with no error shown. Treat it as "no save" instead.
    console.error(`Corrupt save file for "${key}", treating as empty:`, err);
    return null;
  }
});

// Updater status is otherwise invisible - checkForUpdatesAndNotify() only ever logged
// failures to the (production-invisible) main-process console. Forwarding every stage to
// the renderer lets the version banner actually show what's happening instead of silently
// doing nothing from the player's point of view.
export type UpdaterStatus =
  | { state: 'checking' }
  | { state: 'available'; version: string }
  | { state: 'not-available' }
  | { state: 'downloading'; percent: number }
  | { state: 'downloaded'; version: string }
  | { state: 'error'; message: string };

function sendUpdaterStatus(win: BrowserWindow, status: UpdaterStatus) {
  if (!win.isDestroyed()) win.webContents.send('updater:status', status);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1000,
    minHeight: 700,
    backgroundColor: '#12100e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (isDev) {
    win.loadURL('http://localhost:5174');
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  return win;
}

app.whenReady().then(() => {
  const win = createWindow();

  // Packaged builds only - there's no update feed (or app-update.yml) to check against
  // when running from source.
  if (!isDev) {
    autoUpdater.on('checking-for-update', () => sendUpdaterStatus(win, { state: 'checking' }));
    autoUpdater.on('update-available', (info) => sendUpdaterStatus(win, { state: 'available', version: info.version }));
    autoUpdater.on('update-not-available', () => sendUpdaterStatus(win, { state: 'not-available' }));
    autoUpdater.on('download-progress', (progress) =>
      sendUpdaterStatus(win, { state: 'downloading', percent: Math.round(progress.percent) })
    );
    autoUpdater.on('update-downloaded', (info) => sendUpdaterStatus(win, { state: 'downloaded', version: info.version }));
    autoUpdater.on('error', (err) => sendUpdaterStatus(win, { state: 'error', message: err.message }));

    autoUpdater.checkForUpdatesAndNotify().catch((err) => {
      console.error('Auto-update check failed:', err);
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
