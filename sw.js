// Zalli: guarda o app e o Ãºltimo arquivo de postos para abrir sem internet.
// O mapa (OpenFreeMap) e a FIPE nÃ£o sÃ£o guardados aqui: dependem de internet.
const VERSAO = 'zalli-v2';
const ARQUIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/zalli.css',
  'js/app.js', 'js/regras.js', 'js/util.js', 'js/postos.js', 'js/garagem.js', 'js/clube.js',
  'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css', 'vendor/jsQR.js',
  'assets/fontes/archivo-latin-wdth-normal.woff2', 'assets/fontes/inter-latin-wght-normal.woff2',
  'assets/icones/apple-touch-icon.png', 'assets/icones/icone-192.png', 'assets/icones/favicon-64.png',
  'data/postos.json',
];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // mapa e FIPE vÃ£o direto Ã  internet
  if (url.pathname.endsWith('/data/postos.json')) { // dados: tenta a internet; sem ela, o Ãºltimo salvo
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSAO).then(k => k.put('data/postos.json', c)); return r; })
      .catch(() => caches.match('data/postos.json')));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(resp => {
    if (resp.ok) { const c = resp.clone(); caches.open(VERSAO).then(k => k.put(e.request, c)); }
    return resp;
  })));
});
