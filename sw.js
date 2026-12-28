// День — service worker: оболочка приложения из кэша (мгновенный запуск и работа без сети), запросы к базе — только по сети
const PREFIX = "day-";
// в имени кэша — отпечаток страницы (первые 8 знаков sha256 от index.html; стенд сверяет): изменилась страница — изменился
// и этот файл, браузер ставит новый service worker, и открытая страница перезагружается свежей
const CACHE = PREFIX + "30d1ad87";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
// оболочка берется с сервера в обход HTTP-кэша (GitHub Pages отдает max-age 600, иначе в новый кэш могла лечь старая страница)
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
// хранилище кэшей на github.io общее для всех страниц аккаунта — убираем только свои старые кэши
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(new URL("./", self.location).pathname)) return;
  // ответ — из кэша сразу, свежая копия докачивается в фоне; waitUntil не дает браузеру оборвать докачку
  const both = caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true }).then((hit) => ({
    hit,
    net: fetch(new Request(req, { cache: "no-cache" })).then((res) => res.ok ? c.put(req, res.clone()).catch(() => {}).then(() => res) : res).catch(() => hit || Response.error()),
  })));
  e.respondWith(both.then((r) => r.hit || r.net));
  e.waitUntil(both.then((r) => r.net));
});
