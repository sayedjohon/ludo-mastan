/* Ludo Mastan Offline & Asset Cache Service Worker */
const CACHE_NAME = 'ludo-mastan-v7';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/js/aaa_fx_engine.js?v=20261211',
  '/assets/avatars/sayed_johon.jpg',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png'
];

const CDN_ASSETS = [
  'https://cdn.tailwindcss.com/3.4.17',
  'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js'
];

const AUDIO_ASSETS = [
  "/assets/audio/events/evt_jora.mp3",
  "/assets/audio/events/evt_win.mp3",
  "/assets/audio/events/f_double_six.mp3",
  "/assets/audio/events/f_first_six.mp3",
  "/assets/audio/events/f_three_six.mp3",
  "/assets/audio/events/m_double_six.mp3",
  "/assets/audio/events/m_first_six.mp3",
  "/assets/audio/events/m_three_six.mp3",
  "/assets/audio/events/voice_cut.mp3",
  "/assets/audio/events/voice_got_cut.mp3",
  "/assets/audio/events/voice_jora.mp3",
  "/assets/audio/events/voice_paka.mp3",
  "/assets/audio/events/voice_six.mp3",
  "/assets/audio/events/voice_win.mp3",
  "/assets/audio/female/f_momtaz_cry.mp3",
  "/assets/audio/female/f_momtaz_cry_v2.mp3",
  "/assets/audio/female/f_momtaz_cry_v3.mp3",
  "/assets/audio/female/f_momtaz_cut.mp3",
  "/assets/audio/female/f_momtaz_cut2.mp3",
  "/assets/audio/female/f_momtaz_cut_v2.mp3",
  "/assets/audio/female/f_momtaz_cut_v3.mp3",
  "/assets/audio/female/f_momtaz_hurt.mp3",
  "/assets/audio/female/f_momtaz_hurt2.mp3",
  "/assets/audio/female/f_momtaz_hurt_v2.mp3",
  "/assets/audio/female/f_momtaz_hurt_v3.mp3",
  "/assets/audio/female/f_momtaz_laugh.mp3",
  "/assets/audio/female/f_momtaz_laugh_v2.mp3",
  "/assets/audio/female/f_momtaz_laugh_v3.mp3",
  "/assets/audio/female/f_momtaz_six.mp3",
  "/assets/audio/female/f_momtaz_six2.mp3",
  "/assets/audio/female/f_momtaz_six3.mp3",
  "/assets/audio/female/f_momtaz_six_v2.mp3",
  "/assets/audio/female/f_momtaz_six_v3.mp3",
  "/assets/audio/female/f_momtaz_warn.mp3",
  "/assets/audio/female/f_momtaz_warn_v2.mp3",
  "/assets/audio/female/f_momtaz_win.mp3",
  "/assets/audio/female/f_momtaz_win_v2.mp3",
  "/assets/audio/female/f_moushumi_cry.mp3",
  "/assets/audio/female/f_moushumi_cry_v2.mp3",
  "/assets/audio/female/f_moushumi_cry_v3.mp3",
  "/assets/audio/female/f_moushumi_cut.mp3",
  "/assets/audio/female/f_moushumi_cut2.mp3",
  "/assets/audio/female/f_moushumi_cut_v2.mp3",
  "/assets/audio/female/f_moushumi_cut_v3.mp3",
  "/assets/audio/female/f_moushumi_hurt.mp3",
  "/assets/audio/female/f_moushumi_hurt2.mp3",
  "/assets/audio/female/f_moushumi_hurt_v2.mp3",
  "/assets/audio/female/f_moushumi_hurt_v3.mp3",
  "/assets/audio/female/f_moushumi_laugh.mp3",
  "/assets/audio/female/f_moushumi_laugh_v2.mp3",
  "/assets/audio/female/f_moushumi_laugh_v3.mp3",
  "/assets/audio/female/f_moushumi_six.mp3",
  "/assets/audio/female/f_moushumi_six2.mp3",
  "/assets/audio/female/f_moushumi_six3.mp3",
  "/assets/audio/female/f_moushumi_six_v2.mp3",
  "/assets/audio/female/f_moushumi_six_v3.mp3",
  "/assets/audio/female/f_moushumi_warn.mp3",
  "/assets/audio/female/f_moushumi_warn_v2.mp3",
  "/assets/audio/female/f_moushumi_win.mp3",
  "/assets/audio/female/f_moushumi_win_v2.mp3",
  "/assets/audio/female/f_purnima_cry.mp3",
  "/assets/audio/female/f_purnima_cry_v2.mp3",
  "/assets/audio/female/f_purnima_cry_v3.mp3",
  "/assets/audio/female/f_purnima_cut.mp3",
  "/assets/audio/female/f_purnima_cut2.mp3",
  "/assets/audio/female/f_purnima_cut_v2.mp3",
  "/assets/audio/female/f_purnima_cut_v3.mp3",
  "/assets/audio/female/f_purnima_hurt.mp3",
  "/assets/audio/female/f_purnima_hurt2.mp3",
  "/assets/audio/female/f_purnima_hurt_v2.mp3",
  "/assets/audio/female/f_purnima_hurt_v3.mp3",
  "/assets/audio/female/f_purnima_laugh.mp3",
  "/assets/audio/female/f_purnima_laugh_v2.mp3",
  "/assets/audio/female/f_purnima_laugh_v3.mp3",
  "/assets/audio/female/f_purnima_six.mp3",
  "/assets/audio/female/f_purnima_six2.mp3",
  "/assets/audio/female/f_purnima_six3.mp3",
  "/assets/audio/female/f_purnima_six_v2.mp3",
  "/assets/audio/female/f_purnima_six_v3.mp3",
  "/assets/audio/female/f_purnima_warn.mp3",
  "/assets/audio/female/f_purnima_warn_v2.mp3",
  "/assets/audio/female/f_purnima_win.mp3",
  "/assets/audio/female/f_purnima_win_v2.mp3",
  "/assets/audio/female/f_shabnur_cry.mp3",
  "/assets/audio/female/f_shabnur_cry_v2.mp3",
  "/assets/audio/female/f_shabnur_cry_v3.mp3",
  "/assets/audio/female/f_shabnur_cut.mp3",
  "/assets/audio/female/f_shabnur_cut2.mp3",
  "/assets/audio/female/f_shabnur_cut_v2.mp3",
  "/assets/audio/female/f_shabnur_cut_v3.mp3",
  "/assets/audio/female/f_shabnur_hurt.mp3",
  "/assets/audio/female/f_shabnur_hurt2.mp3",
  "/assets/audio/female/f_shabnur_hurt_v2.mp3",
  "/assets/audio/female/f_shabnur_hurt_v3.mp3",
  "/assets/audio/female/f_shabnur_laugh.mp3",
  "/assets/audio/female/f_shabnur_laugh_v2.mp3",
  "/assets/audio/female/f_shabnur_laugh_v3.mp3",
  "/assets/audio/female/f_shabnur_six.mp3",
  "/assets/audio/female/f_shabnur_six2.mp3",
  "/assets/audio/female/f_shabnur_six3.mp3",
  "/assets/audio/female/f_shabnur_six_v2.mp3",
  "/assets/audio/female/f_shabnur_six_v3.mp3",
  "/assets/audio/female/f_shabnur_warn.mp3",
  "/assets/audio/female/f_shabnur_warn_v2.mp3",
  "/assets/audio/female/f_shabnur_win.mp3",
  "/assets/audio/female/f_shabnur_win_v2.mp3",
  "/assets/audio/female/momtaz_cry_1.mp3",
  "/assets/audio/female/momtaz_cry_2.mp3",
  "/assets/audio/female/momtaz_cut_1.mp3",
  "/assets/audio/female/momtaz_cut_2.mp3",
  "/assets/audio/female/momtaz_cut_3.mp3",
  "/assets/audio/female/momtaz_hurt_1.mp3",
  "/assets/audio/female/momtaz_hurt_2.mp3",
  "/assets/audio/female/momtaz_hurt_3.mp3",
  "/assets/audio/female/momtaz_laugh_1.mp3",
  "/assets/audio/female/momtaz_laugh_2.mp3",
  "/assets/audio/female/momtaz_six_1.mp3",
  "/assets/audio/female/momtaz_six_2.mp3",
  "/assets/audio/female/momtaz_six_3.mp3",
  "/assets/audio/female/momtaz_warn_1.mp3",
  "/assets/audio/female/momtaz_win_1.mp3",
  "/assets/audio/female/moushumi_cry_1.mp3",
  "/assets/audio/female/moushumi_cry_2.mp3",
  "/assets/audio/female/moushumi_cut_1.mp3",
  "/assets/audio/female/moushumi_cut_2.mp3",
  "/assets/audio/female/moushumi_cut_3.mp3",
  "/assets/audio/female/moushumi_hurt_1.mp3",
  "/assets/audio/female/moushumi_hurt_2.mp3",
  "/assets/audio/female/moushumi_hurt_3.mp3",
  "/assets/audio/female/moushumi_laugh_1.mp3",
  "/assets/audio/female/moushumi_laugh_2.mp3",
  "/assets/audio/female/moushumi_six_1.mp3",
  "/assets/audio/female/moushumi_six_2.mp3",
  "/assets/audio/female/moushumi_six_3.mp3",
  "/assets/audio/female/moushumi_warn_1.mp3",
  "/assets/audio/female/moushumi_win_1.mp3",
  "/assets/audio/female/purnima_cry_1.mp3",
  "/assets/audio/female/purnima_cry_2.mp3",
  "/assets/audio/female/purnima_cut_1.mp3",
  "/assets/audio/female/purnima_cut_2.mp3",
  "/assets/audio/female/purnima_cut_3.mp3",
  "/assets/audio/female/purnima_hurt_1.mp3",
  "/assets/audio/female/purnima_hurt_2.mp3",
  "/assets/audio/female/purnima_hurt_3.mp3",
  "/assets/audio/female/purnima_laugh_1.mp3",
  "/assets/audio/female/purnima_laugh_2.mp3",
  "/assets/audio/female/purnima_six_1.mp3",
  "/assets/audio/female/purnima_six_2.mp3",
  "/assets/audio/female/purnima_six_3.mp3",
  "/assets/audio/female/purnima_warn_1.mp3",
  "/assets/audio/female/purnima_win_1.mp3",
  "/assets/audio/female/shabnur_cry_1.mp3",
  "/assets/audio/female/shabnur_cry_2.mp3",
  "/assets/audio/female/shabnur_cut_1.mp3",
  "/assets/audio/female/shabnur_cut_2.mp3",
  "/assets/audio/female/shabnur_cut_3.mp3",
  "/assets/audio/female/shabnur_hurt_1.mp3",
  "/assets/audio/female/shabnur_hurt_2.mp3",
  "/assets/audio/female/shabnur_hurt_3.mp3",
  "/assets/audio/female/shabnur_laugh_1.mp3",
  "/assets/audio/female/shabnur_laugh_2.mp3",
  "/assets/audio/female/shabnur_six_1.mp3",
  "/assets/audio/female/shabnur_six_2.mp3",
  "/assets/audio/female/shabnur_six_3.mp3",
  "/assets/audio/female/shabnur_warn_1.mp3",
  "/assets/audio/female/shabnur_win_1.mp3",
  "/assets/audio/male/hero_cry_1.mp3",
  "/assets/audio/male/hero_cry_2.mp3",
  "/assets/audio/male/hero_cut_1.mp3",
  "/assets/audio/male/hero_cut_2.mp3",
  "/assets/audio/male/hero_cut_3.mp3",
  "/assets/audio/male/hero_hurt_1.mp3",
  "/assets/audio/male/hero_hurt_2.mp3",
  "/assets/audio/male/hero_hurt_3.mp3",
  "/assets/audio/male/hero_laugh_1.mp3",
  "/assets/audio/male/hero_laugh_2.mp3",
  "/assets/audio/male/hero_six_1.mp3",
  "/assets/audio/male/hero_six_2.mp3",
  "/assets/audio/male/hero_six_3.mp3",
  "/assets/audio/male/hero_warn_1.mp3",
  "/assets/audio/male/hero_win_1.mp3",
  "/assets/audio/male/kabila_cry_1.mp3",
  "/assets/audio/male/kabila_cry_2.mp3",
  "/assets/audio/male/kabila_cut_1.mp3",
  "/assets/audio/male/kabila_cut_2.mp3",
  "/assets/audio/male/kabila_cut_3.mp3",
  "/assets/audio/male/kabila_hurt_1.mp3",
  "/assets/audio/male/kabila_hurt_2.mp3",
  "/assets/audio/male/kabila_hurt_3.mp3",
  "/assets/audio/male/kabila_laugh_1.mp3",
  "/assets/audio/male/kabila_laugh_2.mp3",
  "/assets/audio/male/kabila_six_1.mp3",
  "/assets/audio/male/kabila_six_2.mp3",
  "/assets/audio/male/kabila_six_3.mp3",
  "/assets/audio/male/kabila_warn_1.mp3",
  "/assets/audio/male/kabila_win_1.mp3",
  "/assets/audio/male/m_hero_cry.mp3",
  "/assets/audio/male/m_hero_cry_v2.mp3",
  "/assets/audio/male/m_hero_cry_v3.mp3",
  "/assets/audio/male/m_hero_cut.mp3",
  "/assets/audio/male/m_hero_cut2.mp3",
  "/assets/audio/male/m_hero_cut_v2.mp3",
  "/assets/audio/male/m_hero_cut_v3.mp3",
  "/assets/audio/male/m_hero_hurt.mp3",
  "/assets/audio/male/m_hero_hurt2.mp3",
  "/assets/audio/male/m_hero_hurt_v2.mp3",
  "/assets/audio/male/m_hero_hurt_v3.mp3",
  "/assets/audio/male/m_hero_laugh.mp3",
  "/assets/audio/male/m_hero_laugh_v2.mp3",
  "/assets/audio/male/m_hero_laugh_v3.mp3",
  "/assets/audio/male/m_hero_six.mp3",
  "/assets/audio/male/m_hero_six2.mp3",
  "/assets/audio/male/m_hero_six3.mp3",
  "/assets/audio/male/m_hero_six_v2.mp3",
  "/assets/audio/male/m_hero_six_v3.mp3",
  "/assets/audio/male/m_hero_warn.mp3",
  "/assets/audio/male/m_hero_warn_v2.mp3",
  "/assets/audio/male/m_hero_win.mp3",
  "/assets/audio/male/m_hero_win_v2.mp3",
  "/assets/audio/male/m_kabila_cry.mp3",
  "/assets/audio/male/m_kabila_cry_v2.mp3",
  "/assets/audio/male/m_kabila_cry_v3.mp3",
  "/assets/audio/male/m_kabila_cut.mp3",
  "/assets/audio/male/m_kabila_cut2.mp3",
  "/assets/audio/male/m_kabila_cut_v2.mp3",
  "/assets/audio/male/m_kabila_cut_v3.mp3",
  "/assets/audio/male/m_kabila_hurt.mp3",
  "/assets/audio/male/m_kabila_hurt2.mp3",
  "/assets/audio/male/m_kabila_hurt_v2.mp3",
  "/assets/audio/male/m_kabila_hurt_v3.mp3",
  "/assets/audio/male/m_kabila_laugh.mp3",
  "/assets/audio/male/m_kabila_laugh_v2.mp3",
  "/assets/audio/male/m_kabila_laugh_v3.mp3",
  "/assets/audio/male/m_kabila_six.mp3",
  "/assets/audio/male/m_kabila_six2.mp3",
  "/assets/audio/male/m_kabila_six3.mp3",
  "/assets/audio/male/m_kabila_six_v2.mp3",
  "/assets/audio/male/m_kabila_six_v3.mp3",
  "/assets/audio/male/m_kabila_warn.mp3",
  "/assets/audio/male/m_kabila_warn_v2.mp3",
  "/assets/audio/male/m_kabila_win.mp3",
  "/assets/audio/male/m_kabila_win_v2.mp3",
  "/assets/audio/male/m_mastan_cry.mp3",
  "/assets/audio/male/m_mastan_cry_v2.mp3",
  "/assets/audio/male/m_mastan_cry_v3.mp3",
  "/assets/audio/male/m_mastan_cut.mp3",
  "/assets/audio/male/m_mastan_cut2.mp3",
  "/assets/audio/male/m_mastan_cut_v2.mp3",
  "/assets/audio/male/m_mastan_cut_v3.mp3",
  "/assets/audio/male/m_mastan_hurt.mp3",
  "/assets/audio/male/m_mastan_hurt2.mp3",
  "/assets/audio/male/m_mastan_hurt_v2.mp3",
  "/assets/audio/male/m_mastan_hurt_v3.mp3",
  "/assets/audio/male/m_mastan_laugh.mp3",
  "/assets/audio/male/m_mastan_laugh_v2.mp3",
  "/assets/audio/male/m_mastan_laugh_v3.mp3",
  "/assets/audio/male/m_mastan_six.mp3",
  "/assets/audio/male/m_mastan_six2.mp3",
  "/assets/audio/male/m_mastan_six3.mp3",
  "/assets/audio/male/m_mastan_six_v2.mp3",
  "/assets/audio/male/m_mastan_six_v3.mp3",
  "/assets/audio/male/m_mastan_warn.mp3",
  "/assets/audio/male/m_mastan_warn_v2.mp3",
  "/assets/audio/male/m_mastan_win.mp3",
  "/assets/audio/male/m_mastan_win_v2.mp3",
  "/assets/audio/male/m_sultan_cry.mp3",
  "/assets/audio/male/m_sultan_cry_v2.mp3",
  "/assets/audio/male/m_sultan_cry_v3.mp3",
  "/assets/audio/male/m_sultan_cut.mp3",
  "/assets/audio/male/m_sultan_cut2.mp3",
  "/assets/audio/male/m_sultan_cut_v2.mp3",
  "/assets/audio/male/m_sultan_cut_v3.mp3",
  "/assets/audio/male/m_sultan_hurt.mp3",
  "/assets/audio/male/m_sultan_hurt2.mp3",
  "/assets/audio/male/m_sultan_hurt_v2.mp3",
  "/assets/audio/male/m_sultan_hurt_v3.mp3",
  "/assets/audio/male/m_sultan_laugh.mp3",
  "/assets/audio/male/m_sultan_laugh_v2.mp3",
  "/assets/audio/male/m_sultan_laugh_v3.mp3",
  "/assets/audio/male/m_sultan_six.mp3",
  "/assets/audio/male/m_sultan_six2.mp3",
  "/assets/audio/male/m_sultan_six3.mp3",
  "/assets/audio/male/m_sultan_six_v2.mp3",
  "/assets/audio/male/m_sultan_six_v3.mp3",
  "/assets/audio/male/m_sultan_warn.mp3",
  "/assets/audio/male/m_sultan_warn_v2.mp3",
  "/assets/audio/male/m_sultan_win.mp3",
  "/assets/audio/male/m_sultan_win_v2.mp3",
  "/assets/audio/male/mastan_cry_1.mp3",
  "/assets/audio/male/mastan_cry_2.mp3",
  "/assets/audio/male/mastan_cut_1.mp3",
  "/assets/audio/male/mastan_cut_2.mp3",
  "/assets/audio/male/mastan_cut_3.mp3",
  "/assets/audio/male/mastan_hurt_1.mp3",
  "/assets/audio/male/mastan_hurt_2.mp3",
  "/assets/audio/male/mastan_hurt_3.mp3",
  "/assets/audio/male/mastan_laugh_1.mp3",
  "/assets/audio/male/mastan_laugh_2.mp3",
  "/assets/audio/male/mastan_six_1.mp3",
  "/assets/audio/male/mastan_six_2.mp3",
  "/assets/audio/male/mastan_six_3.mp3",
  "/assets/audio/male/mastan_warn_1.mp3",
  "/assets/audio/male/mastan_win_1.mp3",
  "/assets/audio/male/sultan_cry_1.mp3",
  "/assets/audio/male/sultan_cry_2.mp3",
  "/assets/audio/male/sultan_cut_1.mp3",
  "/assets/audio/male/sultan_cut_2.mp3",
  "/assets/audio/male/sultan_cut_3.mp3",
  "/assets/audio/male/sultan_hurt_1.mp3",
  "/assets/audio/male/sultan_hurt_2.mp3",
  "/assets/audio/male/sultan_hurt_3.mp3",
  "/assets/audio/male/sultan_laugh_1.mp3",
  "/assets/audio/male/sultan_laugh_2.mp3",
  "/assets/audio/male/sultan_six_1.mp3",
  "/assets/audio/male/sultan_six_2.mp3",
  "/assets/audio/male/sultan_six_3.mp3",
  "/assets/audio/male/sultan_warn_1.mp3",
  "/assets/audio/male/sultan_win_1.mp3"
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
    // Silently warm remaining MP3 voiceovers in small batches without blocking UI
    warmAudioCacheInBackground();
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

  // Navigation (HTML): Network-First when online so updates appear immediately, Cache fallback when offline
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const res = await fetch(req);
        if (res && res.ok) {
          cache.put('/index.html', res.clone());
          return res;
        }
      } catch (_) {}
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
