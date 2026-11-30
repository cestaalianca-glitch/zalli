// Zalli: guarda o app e o último arquivo de postos para abrir sem internet.
// O mapa (OpenFreeMap) e a FIPE não são guardados aqui: dependem de internet.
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
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // mapa e FIPE vão direto à internet
  if (url.pathname.endsWith('/data/postos.json')) { // dados: tenta a internet; sem ela, o último salvo
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSAO).then(k => k.put('data/postos.json', c)); return r; })
      .catch(() => caches.match('data/postos.json')));
    return;
  }
  // App: responde do que está guardado e atualiza em segundo plano (a próxima abertura já vem nova).
  e.respondWith(caches.open(VERSAO).then(async k => {
    const guardado = await k.match(e.request, { ignoreSearch: true });
    const rede = fetch(e.request).then(resp => { if (resp.ok) k.put(e.request, resp.clone()); return resp; }).catch(() => guardado);
    return guardado || rede;
  }));
});
