/* Ludo Mastan Offline & Asset Cache Service Worker */
const CACHE_NAME = 'ludo-mastan-v24';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/assets/css/tailwind.min.css?v=2',
  '/manifest.webmanifest',
  '/js/aaa_fx_engine.js?v=20261214',
  '/assets/avatars/sayed_johon.jpg',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png'
];

const CDN_ASSETS = [
  'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js'
];

const AUDIO_ASSETS = [
  "/assets/audio/dialogue/d_01.mp3",
  "/assets/audio/dialogue/d_02.mp3",
  "/assets/audio/dialogue/d_03.mp3",
  "/assets/audio/dialogue/d_04.mp3",
  "/assets/audio/dialogue/d_05.mp3",
  "/assets/audio/dialogue/d_06.mp3",
  "/assets/audio/dialogue/d_07.mp3",
  "/assets/audio/dialogue/d_08.mp3",
  "/assets/audio/dialogue/d_09.mp3",
  "/assets/audio/dialogue/d_10.mp3",
  "/assets/audio/dialogue/d_11.mp3",
  "/assets/audio/dialogue/d_12.mp3",
  "/assets/audio/dialogue/d_13.mp3",
  "/assets/audio/dialogue/d_14.mp3",
  "/assets/audio/dialogue/d_15.mp3",
  "/assets/audio/dialogue/d_16.mp3",
  "/assets/audio/dialogue/d_17.mp3",
  "/assets/audio/dialogue/d_18.mp3",
  "/assets/audio/dialogue/d_19.mp3",
  "/assets/audio/dialogue/d_20.mp3",
  "/assets/audio/dialogue/d_21.mp3",
  "/assets/audio/dialogue/d_22.mp3",
  "/assets/audio/dialogue/d_23.mp3",
  "/assets/audio/dialogue/d_24.mp3",
  "/assets/audio/dialogue/d_25.mp3",
  "/assets/audio/dialogue/d_26.mp3",
  "/assets/audio/dialogue/d_27.mp3",
  "/assets/audio/dialogue/d_28.mp3",
  "/assets/audio/dialogue/d_30.mp3",
  "/assets/audio/dialogue/d_31.mp3",
  "/assets/audio/dialogue/d_32.mp3",
  "/assets/audio/dialogue/d_33.mp3",
  "/assets/audio/dialogue/d_34.mp3",
  "/assets/audio/dialogue/d_35.mp3",
  "/assets/audio/dialogue/d_36.mp3",
  "/assets/audio/dialogue/d_37.mp3",
  "/assets/audio/dialogue/d_38.mp3",
  "/assets/audio/dialogue/d_39.mp3",
  "/assets/audio/dialogue/d_40.mp3",
  "/assets/audio/dialogue/d_41.mp3",
  "/assets/audio/dialogue/d_42.mp3",
  "/assets/audio/dialogue/d_43.mp3",
  "/assets/audio/dialogue/d_44.mp3",
  "/assets/audio/dialogue/d_45.mp3",
  "/assets/audio/dialogue/d_47.mp3",
  "/assets/audio/dialogue/d_48.mp3",
  "/assets/audio/dialogue/d_49.mp3",
  "/assets/audio/dialogue/d_51.mp3",
  "/assets/audio/dialogue/d_52.mp3",
  "/assets/audio/dialogue/d_53.mp3",
  "/assets/audio/dialogue/d_54.mp3",
  "/assets/audio/dialogue/d_55.mp3",
  "/assets/audio/dialogue/d_56.mp3",
  "/assets/audio/dialogue/d_57.mp3",
  "/assets/audio/dialogue/d_58.mp3",
  "/assets/audio/dialogue/d_59.mp3",
  "/assets/audio/dialogue/d_60.mp3",
  "/assets/audio/dialogue/d_62.mp3",
  "/assets/audio/dialogue/d_63.mp3",
  "/assets/audio/dialogue/d_64.mp3",
  "/assets/audio/dialogue/d_65.mp3",
  "/assets/audio/dialogue/d_66.mp3",
  "/assets/audio/dialogue/d_67.mp3",
  "/assets/audio/dialogue/d_68.mp3",
  "/assets/audio/dialogue/d_69.mp3",
  "/assets/audio/dialogue/d_70.mp3",
  "/assets/audio/dialogue/d_71.mp3",
  "/assets/audio/dialogue/d_72.mp3",
  "/assets/audio/dialogue/d_73.mp3",
  "/assets/audio/dialogue/d_74.mp3",
  "/assets/audio/dialogue/d_75.mp3",
  "/assets/audio/dialogue/d_76.mp3",
  "/assets/audio/dialogue/d_77.mp3",
  "/assets/audio/dialogue/d_78.mp3",
  "/assets/audio/dialogue/d_79.mp3",
  "/assets/audio/dialogue/d_80.mp3",
  "/assets/audio/dialogue/d_81.mp3",
  "/assets/audio/dialogue/d_82.mp3",
  "/assets/audio/dialogue/d_83.mp3",
  "/assets/audio/dialogue/d_84.mp3",
  "/assets/audio/dialogue/d_85.mp3",
  "/assets/audio/dialogue/d_86.mp3",
  "/assets/audio/dialogue/d_87.mp3",
  "/assets/audio/dialogue/d_88.mp3",
  "/assets/audio/dialogue/d_89.mp3",
  "/assets/audio/dialogue/d_90.mp3",
  "/assets/audio/dialogue/d_91.mp3",
  "/assets/audio/dialogue/d_92.mp3",
  "/assets/audio/dialogue/d_93.mp3",
  "/assets/audio/dialogue/d_94.mp3",
  "/assets/audio/dialogue/d_95.mp3",
  "/assets/audio/dialogue/d_96.mp3"
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      // Cache CDN scripts with no-cors fallback so offline styling & confetti work
      for (const url of CDN_ASSETS) {
        try {
          const res = await fetch(url, { mode: 'no-cors' });
          if (res) await cache.put(url, res);
        } catch (_) {}
      }
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

let cacheProgress = { loaded: 0, total: AUDIO_ASSETS.length, done: false };
let warmingStarted = false;

async function broadcastProgress() {
  try {
    const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
    for (const client of clients) {
      client.postMessage({ type: 'VOICE_CACHE_PROGRESS', ...cacheProgress });
    }
  } catch (_) {}
}

async function warmAudioCacheInBackground() {
  if (warmingStarted) return;
  warmingStarted = true;
  try {
    const cache = await caches.open(CACHE_NAME);
    let loaded = 0;
    const missing = [];
    for (const url of AUDIO_ASSETS) {
      if (await cache.match(url)) loaded++;
      else missing.push(url);
    }
    cacheProgress = { loaded, total: AUDIO_ASSETS.length, done: missing.length === 0 };
    await broadcastProgress();
    if (missing.length === 0) return;

    const BATCH = 2;
    for (let i = 0; i < missing.length; i += BATCH) {
      const slice = missing.slice(i, i + BATCH);
      await Promise.all(slice.map(async (url) => {
        try {
          const res = await fetch(url);
          if (res && res.ok) {
            await cache.put(url, res);
            loaded++;
          }
        } catch (_) {}
      }));
      cacheProgress = { loaded, total: AUDIO_ASSETS.length, done: i + BATCH >= missing.length };
      await broadcastProgress();
      // Yield 60ms so live game audio never competes with background precache
      await new Promise((r) => setTimeout(r, 60));
    }
  } catch (_) {}
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'GET_VOICE_CACHE_STATUS') {
    warmAudioCacheInBackground();
    if (event.source) {
      event.source.postMessage({ type: 'VOICE_CACHE_PROGRESS', ...cacheProgress });
    } else {
      broadcastProgress();
    }
  }
});

async function buildRangeResponse(req, cached) {
  const rangeHeader = req.headers.get('range');
  if (!rangeHeader) return cached;
  const buf = await cached.arrayBuffer();
  const total = buf.byteLength;
  const m = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!m || total === 0) return cached;
  const start = Math.min(Number(m[1]), total - 1);
  const end = m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
  const slice = buf.slice(start, end + 1);
  return new Response(slice, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(slice.byteLength),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Navigation (HTML): Fast-timeout Network-First (2.2s) so slow/offline PWA launches open instantly from cache
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 2200) : null;
      try {
        const res = await fetch(req, ctrl ? { signal: ctrl.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (res && res.ok) {
          cache.put('/index.html', res.clone());
          return res;
        }
      } catch (_) {
        if (timer) clearTimeout(timer);
      }
      const cached = await cache.match('/index.html') || await cache.match('/');
      return cached || Response.error();
    })());
    return;
  }

  // Cache-First for all local assets, JS, and CDN resources (Tailwind, Fonts, Confetti)
  const isCacheableOrigin =
    url.origin === self.location.origin ||
    url.hostname.includes('tailwindcss.com') ||
    url.hostname.includes('jsdelivr.net') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com');

  if (!isCacheableOrigin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req, { ignoreSearch: false, ignoreVary: true });
    if (cached) return buildRangeResponse(req, cached);

    try {
      const res = await fetch(req);
      if (res && res.status === 200) {
        cache.put(req, res.clone());
      } else if (res && res.type === 'opaque') {
        cache.put(req, res.clone());
      }
      return res;
    } catch (_) {
      return cached || Response.error();
    }
  })());
});
