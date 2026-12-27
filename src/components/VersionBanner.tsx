import { useEffect, useState } from 'react';

// Self-contained - reads window.appInfo (see electron/preload.ts) directly rather than
// taking props, since nothing else in the app needs this state. Absent entirely when
// running the plain Vite dev server in a browser (no Electron preload), so every call
// here is optional-chained.
export function VersionBanner() {
  const [version, setVersion] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    window.appInfo?.getVersion().then(setVersion);
    const unsubscribe = window.appInfo?.onUpdaterStatus((s) => {
      switch (s.state) {
        case 'checking':
          setStatus('Checking for updates…');
          break;
        case 'available':
          setStatus(`Update ${s.version} found - downloading…`);
          break;
        case 'not-available':
          setStatus(null);
          break;
        case 'downloading':
          setStatus(`Downloading update… ${s.percent}%`);
          break;
        case 'downloaded':
          setStatus(`Update ${s.version} ready - restart to install`);
          break;
        case 'error':
          setStatus(`Update check failed: ${s.message}`);
          break;
      }
    });
    return unsubscribe;
  }, []);

  if (!version) return null;

  return (
    <div className="version-banner">
      <span>v{version}</span>
      {status && <span className="version-banner-status"> - {status}</span>}
    </div>
  );
}
