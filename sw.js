'use strict';

const CACHE_NAME = 'ggi1-workbench-v1';

const STATIC_ASSETS = [
  './',
  './index.html',
  './styles/app.css',
  './manifest.webmanifest',
  './assets/icons/icon.svg',
  './assets/fonts/public-sans-latin.woff2',
  './assets/fonts/public-sans-latin-ext.woff2',
  './assets/fonts/jetbrains-mono-latin.woff2',
  './assets/fonts/jetbrains-mono-latin-ext.woff2',
  './data/syllabus.js',
  './data/cheatsheet.js',
  './data/quizzes.js',
  './js/algos.js',
  './js/store.js',
  './js/sync.js',
  './js/lab.js',
  './js/trainer.js',
  './js/app.js'
];

function isCacheFirstPath(pathname) {
  return (
    pathname.includes('/assets/fonts/') ||
    pathname.includes('/assets/icons/') ||
    pathname.endsWith('/manifest.webmanifest')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        STATIC_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('ggi1-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response && response.ok) {
    cache.put(request, response.clone()).catch(() => null);
  }
  return response;
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => null);
    }
    return response;
  } catch (_err) {
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    if (request.mode === 'navigate') {
      const shell = await cache.match('./index.html');
      if (shell) {
        return shell;
      }
    }
    throw _err;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }
  if (isCacheFirstPath(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirst(request));
  }
});
