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
}

app.whenReady().then(() => {
  createWindow();

  // Packaged builds only - there's no update feed (or app-update.yml) to check against
  // when running from source. Silently downloads in the background and prompts to
  // restart once the update is ready; errors just get logged, never surfaced to the
  // player mid-game.
  if (!isDev) {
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
