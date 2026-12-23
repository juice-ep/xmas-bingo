import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';

// precaches the built app shell so it opens offline / installs as a PWA
const serviceWorker = () => ({
  name: 'sw', apply: 'build',
  generateBundle(_, bundle) {
    const files = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
      ...Object.keys(bundle).filter((f) => !f.endsWith('.html') && !f.endsWith('.woff')).map((f) => `./${f}`)];
    const v = 'xb-' + createHash('sha1').update(files.join() + Object.values(bundle).map((b) => b.code || b.source).join()).digest('hex').slice(0, 10);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `
const V='${v}', FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('xb-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
e.respondWith(caches.match(r,{ignoreSearch:r.mode==="navigate",ignoreVary:true}).then(hit=>hit||fetch(r)));});
` });
  },
});
export default defineConfig({ base: './', plugins: [react(), serviceWorker()] });
