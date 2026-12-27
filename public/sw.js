// Refresh with node test/offline.test.js --refresh after changing the shell.
const prefix = "tripwire-shell-";
const revision = "ddfa75718228d370";
const cacheName = prefix + revision;
const shell = [
  "/",
  "/account.js",
  "/app.js",
  "/mobile.js",
  "/practice.js",
  "/print.js",
  "/rules.js",
  "/sound.js",
  "/trailer.js",
  "/views.js",
  "/qr/qrcode.mjs",
  "/webauthn/browser.mjs",
  "/editions/blurt.js",
  "/editions/cat.js",
  "/editions/deck.js",
  "/editions/lettering.js",
  "/editions/mouths.js",
  "/editions/orchestra.js",
  "/editions/panels.js",
  "/editions/photo.js",
  "/editions/relay.js",
  "/editions/whisper.js",
  "/editions/wire.js",
  "/manaburn/src/theme-init.js",
  "/manaburn/src/theme.mjs",
  "/manaburn/src/springs.mjs",
  "/manaburn/src/manaburn.css",
  "/manaburn/src/mark.svg",
  "/manaburn/src/mark-dark.svg",
  "/manaburn/src/fonts/ibm-plex-mono-latin-400-normal.woff2",
  "/manaburn/src/fonts/ibm-plex-mono-latin-500-normal.woff2",
  "/manaburn/src/fonts/ibm-plex-sans-latin-400-normal.woff2",
  "/manaburn/src/fonts/ibm-plex-sans-latin-500-normal.woff2",
  "/manaburn/src/fonts/ibm-plex-sans-latin-600-normal.woff2",
  "/manaburn/src/fonts/instrument-serif-latin-400-normal.woff2",
  "/manaburn/src/fonts/instrument-serif-latin-400-italic.woff2",
  "/bangers/Bangers-Regular.ttf",
  "/game.css",
  "/blurt.css",
  "/mobile.css",
  "/trailer.css",
  "/account.css",
  "/grain.svg",
  "/mark.svg",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/apple-touch-icon.png",
  "/icon-192.png",
  "/icon-512.png",
  "/maskable-512.png",
];

// Install a complete snapshot. Let existing games finish before activation.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(cacheName).then((cache) =>
      cache.addAll(
        shell.map(
          (path) =>
            new Request(path, {
              credentials: "omit",
              cache: path.startsWith("/assets/") ? "default" : "reload",
              redirect: "error",
            }),
        ),
      ),
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== cacheName)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
});

// If the connection returns halfway through an offline launch, finish booting
// that document from the same snapshot. A new navigation always tries online.
const offlineStarts = new Set();
async function networkFirst(event, path) {
  const { request, clientId, resultingClientId } = event;
  const snapshot = () => caches.match(path, { cacheName });
  // A lazy chunk can outlive its deployment in an open room.
  if (path.startsWith("/assets/") || (path !== "/" && offlineStarts.has(clientId))) {
    const asset = await snapshot();
    if (asset) return asset;
  }
  let response;
  try {
    const options =
      path === "/" && AbortSignal.timeout
        ? { signal: AbortSignal.timeout(5000) }
        : {};
    response = await fetch(request, options);
    if (response.status < 500) return response;
  } catch {
    // The network is down or the navigation timed out.
  }
  // Only ever read the public snapshot. No query URLs or room data go in.
  const saved = await snapshot();
  if (saved && path === "/" && resultingClientId) {
    offlineStarts.add(resultingClientId);
    setTimeout(() => offlineStarts.delete(resultingClientId), 30000);
  }
  return saved || response || Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !shell.includes(url.pathname))
    return;
  if (url.pathname === "/" ? request.mode !== "navigate" : url.search) return;
  event.respondWith(networkFirst(event, url.pathname));
});
