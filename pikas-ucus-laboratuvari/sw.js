/* PİKAS: only the release's named static teaching files are cached. */
'use strict';
const RELEASE = "3c467b52074ddf8d0409";
const FILES = ["./PIKAS_Model_Serisi.csv","./assets/akustik-dalga.svg","./assets/atolye.css","./assets/giris.js","./assets/laboratuvar.js","./assets/mic.css","./assets/mic.js","./assets/pwa/apple-touch-icon.png","./assets/pwa/icon-192.png","./assets/pwa/icon-512.png","./assets/pwa/install.css","./assets/pwa/install.js","./assets/pwa/maskable-192.png","./assets/pwa/maskable-512.png","./assets/ses-dalgalari.webp","./assets/site.css","./assets/telemetry-core.js","./assets/telemetry.js","./assets/theme.css","./assets/theme.js","./assets/ucus.css","./assets/usage.js","./index.html","./manifest.webmanifest","./rehber/pikas-kapak.jpg","./rehber/pikas-kullanim.mp4","./rehber/pikas-kullanim.vtt","./rehber/rehber.css","./rehber/rehber.js","./rehber/ses/01.mp3","./rehber/ses/02.mp3","./rehber/ses/03.mp3","./rehber/ses/04.mp3","./rehber/ses/05.mp3","./rehber/ses/06.mp3","./rehber/ses-kaynagi.txt"];
const BASE = new URL(self.registration.scope);
const PREFIX = 'pikas-static|' + BASE.pathname + '|';
const CACHE = PREFIX + RELEASE;
const ALLOWED = new Set(FILES.map(p => new URL(p, BASE).href));
const INDEX = new URL('index.html', BASE).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      // addAll is atomic. No authentication headers, cookies or personal data enter this cache.
      await cache.addAll(FILES.map(path => new Request(new URL(path, BASE), {
        cache: 'reload', credentials: 'omit', mode: 'same-origin', redirect: 'error'
      })));
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
    // Let open tabs finish on the previous release; the new worker activates after they close.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

function rangeError(size) {
  return new Response(null, {
    status: 416,
    headers: {'Content-Range': 'bytes */' + size, 'Accept-Ranges': 'bytes'}
  });
}

async function mediaRange(response, range) {
  const blob = await response.blob();
  const size = blob.size;
  const m = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!m || (!m[1] && !m[2]) || size === 0) return rangeError(size);
  let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  let end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
      start < 0 || start >= size || end < start) return rangeError(size);
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Type': response.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Length': String(end - start + 1),
      'Content-Range': 'bytes ' + start + '-' + end + '/' + size
    }
  });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('authorization')) return;
  const url = new URL(request.url);
  if (url.origin !== BASE.origin || url.search) return;
  const asset = request.mode === 'navigate' && url.href === BASE.href ? INDEX : url.href;
  if (!ALLOWED.has(asset)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(asset);
    if (!hit) return fetch(request);
    const range = request.headers.get('Range');
    if (range && /\.(?:mp4|webm|mp3|wav|ogg|m4a)$/i.test(url.pathname)) {
      // Single/suffix ranges are used by browsers for progressive media seeking.
      if (range.includes(',')) return hit; // A server may ignore an unsupported multi-range.
      return mediaRange(hit, range);
    }
    return hit;
  })());
});
