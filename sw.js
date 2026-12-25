// Azulejo das Palavras - service worker (funcionamento offline)
// Ao publicar uma nova versão, aumente o número abaixo.
// Numeração desde 24/12/2026: 0.310, por publicar (três casas); a 1.0 fica para a publicação. Ver LEIA-PRIMEIRO.md.
const VERSION = 'azulejo-v0.320';
const FILES = ['./', './index.html', './app.js', './config.js', './guard.js', './sw-register.js', './privacidade.html', './privacidade-br.html', './manifest.webmanifest',
  './fonts/bricolage-grotesque-latin-500-normal.woff2', './fonts/bricolage-grotesque-latin-700-normal.woff2', './fonts/bricolage-grotesque-latin-800-normal.woff2',
  './fonts/figtree-latin-400-normal.woff2', './fonts/figtree-latin-500-normal.woff2', './fonts/figtree-latin-600-normal.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon.png'];
// Só estes caminhos (relativos ao âmbito) entram na cache: evita guardar
// páginas de erro, URLs com parâmetros arbitrários ou ficheiros inesperados.
const SCOPE = new URL('./', self.location).pathname;
const ALLOWED = new Set(FILES.map(f => new URL(f, self.location).pathname));
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});
// Ao ativar, apaga só as versões antigas do Azulejo. A cache é de todo o endereço do site,
// por isso as de outros jogos no mesmo endereço ficam como estão.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('azulejo-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Fontes do Google: pedido CORS (permite verificar o estado) e só respostas 200 vão para a cache
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req.url);
      const net = fetch(req.url, {mode: 'cors', credentials: 'omit'}).then(r => {
        if (r.ok && r.type === 'cors') c.put(req.url, r.clone());
        return r;
      }).catch(() => hit || Response.error());
      return hit || net;
    }));
    return;
  }
  if (url.origin !== location.origin || !url.pathname.startsWith(SCOPE)) return;
  // Tudo sai da cache desta versão, que foi preenchida de uma só vez ao instalar: assim o index.html e o
  // app.js são sempre da mesma versão. As versões novas chegam com um sw.js novo (ver sw-register.js).
  // Navegação: devolve o index.html (sem parâmetros).
  // A política de privacidade é uma página à parte e abre-se a si própria.
  const isNav = req.mode === 'navigate' && !/\/privacidade(-br)?\.html$/.test(url.pathname);
  const key = isNav ? new URL('./index.html', self.location).href : url.origin + url.pathname;
  if (!isNav && !ALLOWED.has(url.pathname)) return;      // fora da lista: rede normal, sem cache
  e.respondWith(caches.open(VERSION).then(c => c.match(key)).then(r => r || fetch(isNav ? key : req, {cache: 'no-cache'})));
});
