import {defineConfig} from 'vite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

export default defineConfig({
  plugins: [{
    name: 'onelink-offline',
    enforce: 'post',
    generateBundle(_, bundle) {
      const assets = [...Object.keys(bundle).filter(name => name.startsWith('assets/')), 'manifest.webmanifest','onelink.svg'].sort();
      const version = createHash('sha256').update(readFileSync('index.html')).update(readFileSync('public/manifest.webmanifest')).update(readFileSync('public/onelink.svg')).update(JSON.stringify(assets)).digest('hex').slice(0,16);
      this.emitFile({type:'asset',fileName:'onelink-sw.js',source:`
const cacheName = 'onelink-shell-${version}';
const assets = ${JSON.stringify(assets.map(name=>'/'+name))};
self.addEventListener('install', event => event.waitUntil(
  caches.open(cacheName).then(cache => cache.addAll(['/', ...assets]))
));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k=>k.startsWith('onelink-shell-') && k!==cacheName).map(k=>caches.delete(k))))
));
self.addEventListener('fetch', event => {
  const u = new URL(event.request.url);
  if (u.origin !== location.origin || event.request.method !== 'GET' || u.search) return;
  if (u.pathname === '/' || assets.includes(u.pathname)) {
    event.respondWith(caches.open(cacheName).then(async cache =>
      (await cache.match(u.pathname)) || fetch(event.request)));
  }
});`});
    }
  }]
});
