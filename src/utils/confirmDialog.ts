// window.confirm() is a native, OS-level blocking dialog. In the packaged Electron app
// (not the dev browser, which is why this was hard to reproduce) closing one can leave the
// main window's webContents without real keyboard focus - mouse clicks still work (the
// window looks focused), but no keystroke reaches any input until the window is refocused
// some other way (e.g. alt-tabbing away and back). Forcing window.focus() right after
// wasn't enough to reliably reclaim it, so this renders an in-app modal instead of a native
// dialog at all, sidestepping the Electron/Chromium focus quirk entirely.
//
// Every confirm() call in this app must go through this (now async) function instead of
// calling window.confirm directly. <ConfirmModalHost /> (mounted once near the app root)
// is what actually renders the prompt; this module just relays the request to it.
export interface ConfirmRequest {
  message: string;
  resolve: (result: boolean) => void;
}

type Listener = (request: ConfirmRequest | null) => void;

let listener: Listener | null = null;

export function registerConfirmListener(fn: Listener | null): void {
  listener = fn;
}

export function confirmDialog(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!listener) {
      // ConfirmModalHost isn't mounted for some reason - fall back rather than hang forever.
      resolve(window.confirm(message));
      return;
    }
    listener({
      message,
      resolve: (result) => {
        listener?.(null);
        resolve(result);
      }
    });
  });
}
