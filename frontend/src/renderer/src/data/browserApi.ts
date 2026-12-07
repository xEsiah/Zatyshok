/**
 * Shim de `window.api` pour le mode navigateur (dev web sans Electron).
 * Electron injecte le vrai pont via preload ; ici on mime le stockage avec
 * localStorage et les actions fenêtre deviennent des no-op.
 */

const noop = (): void => undefined

const browserApi = {
  setStoreValue: (key: string, value: string): void => {
    localStorage.setItem(key, value)
  },
  getStoreValue: async (key: string): Promise<string | null> => localStorage.getItem(key),
  deleteStoreValue: (key: string): void => {
    localStorage.removeItem(key)
  },
  setLayout: noop,
  closeWindow: noop,
  minimizeWindow: noop,
  onProtocolLink: () => {
    return () => undefined
  }
}

/** À appeler au boot du renderer : installe le shim si Electron est absent. */
export const installBrowserApi = (): void => {
  if (!window.api) {
    window.api = browserApi
    console.info('[dev-web] window.api shim installé (navigateur)')
  }
}
