export {};

// Mirrors electron/main.ts's UpdaterStatus - duplicated rather than imported since this
// file is compiled as part of the Vite/renderer side, not electron/tsconfig.json's
// program, and the two already don't share a tsconfig project reference.
type UpdaterStatus =
  | { state: 'checking' }
  | { state: 'available'; version: string }
  | { state: 'not-available' }
  | { state: 'downloading'; percent: number }
  | { state: 'downloaded'; version: string }
  | { state: 'error'; message: string };

declare global {
  interface Window {
    storage: {
      save: (key: string, data: unknown) => Promise<boolean>;
      load: (key: string) => Promise<unknown | null>;
    };
    // Absent when running the plain Vite dev server in a browser (no Electron preload) -
    // any renderer code using this must treat it as optional.
    appInfo?: {
      getVersion: () => Promise<string>;
      onUpdaterStatus: (callback: (status: UpdaterStatus) => void) => () => void;
    };
  }
}
