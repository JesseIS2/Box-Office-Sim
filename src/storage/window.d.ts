export {};

declare global {
  interface Window {
    storage: {
      save: (key: string, data: unknown) => Promise<boolean>;
      load: (key: string) => Promise<unknown | null>;
    };
  }
}
