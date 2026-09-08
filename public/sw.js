const CACHE_NAME = "nexo-estoque-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.add(OFFLINE_URL)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nomes) =>
        Promise.all(
          nomes
            .filter(
              (nome) =>
                nome.startsWith("nexo-estoque-") && nome !== CACHE_NAME,
            )
            .map((nome) => caches.delete(nome)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const requisicao = event.request;
  const url = new URL(requisicao.url);

  if (requisicao.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  if (requisicao.mode === "navigate") {
    event.respondWith(
      fetch(requisicao).catch(() => caches.match(OFFLINE_URL)),
    );
    return;
  }

  const recursoEstatico =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/pwa-icon/") ||
    url.pathname === "/favicon.ico";

  if (!recursoEstatico) {
    return;
  }

  event.respondWith(
    caches.match(requisicao).then((respostaSalva) => {
      if (respostaSalva) {
        return respostaSalva;
      }

      return fetch(requisicao).then((resposta) => {
        if (resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(requisicao, copia));
        }

        return resposta;
      });
    }),
  );
});
