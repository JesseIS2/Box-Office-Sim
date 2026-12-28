// window.confirm() is a native, OS-level blocking dialog. In the packaged Electron app
// (not the dev browser, which is why this was hard to reproduce) it can leave the main
// window's webContents without real keyboard focus once the dialog closes - mouse clicks
// still work (the window looks focused), but no keystroke reaches any input until the
// window is refocused some other way (e.g. alt-tabbing away and back). This is a known
// Electron/Chromium quirk around native dialogs, not a bug in this app's own code.
//
// Every confirm() call in this app must go through this wrapper instead of calling
// window.confirm directly, so focus gets explicitly reclaimed afterward. The setTimeout
// (rather than calling window.focus() immediately) lets the dialog's own close/teardown
// finish first - focusing before that can be a no-op.
export function confirmDialog(message: string): boolean {
  const result = window.confirm(message);
  setTimeout(() => window.focus(), 0);
  return result;
}
