import { useEffect, useState } from 'react';
import { load, save } from './store';
import { Btn, Card } from './ui';

// the browser may fire this before React mounts, so keep hold of it
let deferred = null;
const subs = new Set();
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; subs.forEach((f) => f()); });
window.addEventListener('appinstalled', () => { deferred = null; save('xb.noInstall', true); subs.forEach((f) => f()); });

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

export default function InstallNudge() {
  const [, redraw] = useState(0);
  useEffect(() => { const f = () => redraw((n) => n + 1); subs.add(f); return () => subs.delete(f); }, []);
  if (installed() || load('xb.noInstall')) return null;
  const install = async () => { const e = deferred; deferred = null; e.prompt(); await e.userChoice; redraw((n) => n + 1); };
  return (
    <Card edge="gold">
      <h2>📲 Install the app</h2>
      {deferred ? (
        <><p>One tap puts Xmas Bingo on your home screen, full screen.</p><Btn tone="gold" fullWidth onClick={install}>Install</Btn></>
      ) : ios ? (
        <p>In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>. Do this before you join, then play from the new icon.</p>
      ) : (
        <p>Open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</p>
      )}
      <button className="link" onClick={() => { save('xb.noInstall', true); redraw((n) => n + 1); }}>Not now</button>
    </Card>
  );
}
