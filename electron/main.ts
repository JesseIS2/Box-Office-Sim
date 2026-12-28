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

// Async, not writeFileSync - most UI actions fire off several of these saves (people,
// movies, studios, franchises, series...) back to back, and a sync write blocks the whole
// main process (window redraw included) for each one in turn. Writing async lets them run
// concurrently instead of serially stalling the app on every button press.
ipcMain.handle('storage:save', async (_event, key: string, data: unknown) => {
  await fs.promises.writeFile(dataFilePath(key), JSON.stringify(data, null, 2), 'utf-8');
  return true;
});

ipcMain.handle('app:getVersion', () => app.getVersion());

ipcMain.handle('storage:load', async (_event, key: string) => {
  const file = dataFilePath(key);
  if (!fs.existsSync(file)) return null;
  const raw = await fs.promises.readFile(file, 'utf-8');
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

  // DevTools are otherwise impossible to reach in a packaged build - there's no menu bar
  // accelerator for it by default, so a bug that only shows up there (like inputs not
  // accepting keystrokes) can never be diagnosed from a bug report alone. F12 opens them
  // in both dev and production.
  win.webContents.on('before-input-event', (_event, input) => {
    if (input.type === 'keyDown' && input.key === 'F12') {
      win.webContents.toggleDevTools();
    }
  });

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
