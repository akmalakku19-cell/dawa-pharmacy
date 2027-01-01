/* DAWA Pharmacy — v14 Balance tally (opening separate; Home balance cards + Reports tap for breakup; settled-credit edit, negative split and pre-opening entry safeguards); v13 Avg sale in hero (month income ÷ elapsed days) replacing Profit; v12 sync-popup fix (Drive load adopts the
   Drive timestamp, Auto Sync loads silently, Cancel remembered;
   v11 force-update, v10 calendar full-month +
   swipe side-only + round Gold Halo + kept; v9 Expenses-compare
   sizes, v8 Auto Sync, English only, max 3 admins kept).
   Problem: Abdul's phone kept showing v9 after close/reopen —
   navigations used the default HTTP cache and the page never
   checked for a newer version, so the v10 upload sat unseen.
   Fix (same proven pattern as Abdul Apps Hub / Expenses Tracker):
   page navigations are NETWORK-FIRST with cache:'no-store' (fresh
   HTML on every open when online, cached copy only as the offline
   fallback), ?fresh= always bypasses straight to the network, and
   only old DAWA caches are deleted on activate — other Abdul apps
   share this origin, so their caches are never touched.
   Account/entries/opening/sync data live in local storage, never
   in this cache — untouched. */
var CACHE = "dawa-v14";
var CORE = ["./", "./index.html", "./manifest.webmanifest",
  "./dawa-logo.png", "./shop-bg.jpg", "./icon-192.png",
  "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        return c.addAll(CORE.map(function (u) {
          return new Request(u, { cache: "reload" });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return (k === CACHE || k.indexOf("dawa-") !== 0)
          ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* Page asks a waiting worker to take over immediately. */
self.addEventListener("message", function (e) {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* Only the DAWA folder — never intercept Abdul's other apps. */
  var scope = new URL("./", self.location.href).pathname;
  if (url.pathname.indexOf(scope) !== 0) return;
  /* Self-update check / force reload must always reach the network. */
  if (url.searchParams.has("fresh")) return;

  var isPage = req.mode === "navigate" ||
    url.pathname === scope ||
    /\/index\.html$/.test(url.pathname);

  if (isPage) {
    /* NETWORK-FIRST for the page itself: a new upload shows on the
       very next open. Cache is only the offline fallback, and every
       fresh copy replaces the cached one. */
    e.respondWith(
      fetch(req, { cache: "no-store" }).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) {
            c.put("./index.html", copy);
          });
        }
        return res;
      }).catch(function () {
        return caches.match("./index.html", { ignoreSearch: true })
          .then(function (hit) {
            return hit || caches.match(req, { ignoreSearch: true });
          });
      })
    );
    return;
  }

  /* Assets (logo/shop photo/icons/manifest): cache-first, refresh
     in the background. */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
