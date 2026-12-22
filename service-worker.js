const CACHE_NAME = "pos-stock-v43";
const FILES_TO_CACHE = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  // แคชเฉพาะไฟล์ของแอปเอง กับไลบรารีจาก CDN ที่ใช้
  // ส่วนการคุยกับ Firebase (firestore.googleapis.com ฯลฯ) ปล่อยผ่าน ไม่แตะ
  const reqUrl = new URL(event.request.url);
  const cdnHosts = ["cdnjs.cloudflare.com", "unpkg.com", "www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"];
  if (reqUrl.origin !== self.location.origin && cdnHosts.indexOf(reqUrl.hostname) === -1) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((response) => {
          // เก็บไฟล์ของแอป (200) และไฟล์ข้ามโดเมนแบบ opaque (เช่นไลบรารีสแกน) ไว้ใช้ตอนออฟไลน์
          if (response && (response.status === 200 || response.type === "opaque")) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});

// แตะการแจ้งเตือน → เปิด/โฟกัสแอปร้าน แล้วไปแท็บออเดอร์
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) { c.postMessage({ type: "open-orders" }); return c.focus(); }
      }
      return self.clients.openWindow("./index.html#orders");
    })
  );
});
