// Offline cache: on install, save the page, its map library, and map tiles for the city.
// Tiles go one by one into the cache, so an install that fails on bad signal resumes where it stopped next time.
const CACHE = "qro-v1";
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
const LAYERS = ["World_Dark_Gray_Base", "World_Dark_Gray_Reference"];
const SHELL = [
  "./",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js",
];

// [south, west, north, east, minZoom, maxZoom]; 16 is the tiles' native max (the map overzooms to 18).
const spot = (lat, lng) => [lat - 0.006, lng - 0.006, lat + 0.006, lng + 0.006, 15, 16];
const REGIONS = [
  [20.52, -100.48, 20.73, -100.19, 10, 15], // whole metro, airport included
  [20.575, -100.412, 20.605, -100.368, 16, 16], // Centro + hotel
  spot(20.5349, -100.2491), // PyME
  spot(20.6482, -100.4027), // Tacos Los Güeros
  spot(20.5301, -100.3594), // Cimatario
  spot(20.6217, -100.1965), // airport
];

const tileXY = (lat, lng, z) => {
  const n = 2 ** z;
  return [Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n)];
};
const tileUrls = () => {
  const urls = new Set();
  for (const [s, w, n, e, z0, z1] of REGIONS)
    for (let z = z0; z <= z1; z++) {
      const [x0, y0] = tileXY(n, w, z), [x1, y1] = tileXY(s, e, z);
      for (let x = x0; x <= x1; x++)
        for (let y = y0; y <= y1; y++) for (const l of LAYERS) urls.add(`${ESRI}/${l}/MapServer/tile/${z}/${y}/${x}`);
    }
  return [...urls];
};

const tell = async (msg) => (await self.clients.matchAll({ includeUncontrolled: true })).forEach((c) => c.postMessage(msg));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);

    const urls = tileUrls();
    let done = 0;
    const queue = [...urls];
    const worker = async () => {
      for (let url; (url = queue.shift()); ) {
        if (!(await cache.match(url))) {
          const res = await fetch(url, { mode: "cors" });
          if (!res.ok) throw new Error(`tile ${res.status}: ${url}`);
          await cache.put(url, res);
        }
        if (++done % 50 === 0 || done === urls.length) tell({ saved: done, total: urls.length });
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
    tell({ ready: true });
  })());
});

// The page itself: network first so edits show up, cache when offline.
// Everything else (tiles, Leaflet): cache first, and keep any new tile she pans to.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        cache.put("./", res.clone());
        return res;
      } catch {
        return cache.match("./");
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req.url);
    if (hit) return hit;
    // Leaflet requests tiles as no-cors (opaque, uncacheable as "ok"); refetch them with CORS instead.
    if (!req.url.startsWith(ESRI)) return fetch(req);
    const res = await fetch(req.url, { mode: "cors" });
    if (res.ok) cache.put(req.url, res.clone());
    return res;
  })());
});
