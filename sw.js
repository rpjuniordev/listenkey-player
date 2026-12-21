// Service worker: deixa o Player funcionar sem internet e recebe arquivos do "Compartilhar".
// Toda vez que mudar qualquer arquivo do app, aumente a versão do cache.
const CACHE = "listenkey-player-v1";
const ARQUIVOS = [
  "./", "index.html", "style.css", "app.js", "banco.js", "zip.js", "teoria.js", "telas.js", "apoio.js",
  "lib/qrcode.mjs", "manifest.webmanifest",
  "icones/icone-192.png", "icones/icone-512.png", "icones/icone-maskable-512.png", "icones/favicon.png",
  "kit/prato.png", "kit/chimbal.png", "kit/caixa.png", "kit/bumbo.png",
  "fontes/poppins-latin-400-normal.woff2", "fontes/poppins-latin-500-normal.woff2",
  "fontes/poppins-latin-600-normal.woff2", "fontes/poppins-latin-700-normal.woff2",
  "fontes/roboto-mono-latin-400-normal.woff2", "fontes/roboto-mono-latin-700-normal.woff2",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith("listenkey-player-") && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// mesmo banco do banco.js: o arquivo compartilhado fica em "recebidos" até o app abrir
function guardarRecebidos(arquivos) {
  return new Promise((ok, erro) => {
    const r = indexedDB.open("listenkey-player", 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore("musicas", { keyPath: "id" });
      db.createObjectStore("conteudo", { keyPath: "id" });
      db.createObjectStore("recebidos", { autoIncrement: true });
    };
    r.onerror = () => erro(r.error);
    r.onsuccess = () => {
      const tx = r.result.transaction("recebidos", "readwrite");
      for (const f of arquivos) tx.objectStore("recebidos").add({ nome: f.name, blob: f });
      tx.oncomplete = ok;
      tx.onerror = () => erro(tx.error);
    };
  });
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === "POST" && url.pathname.endsWith("/compartilhar")) {
    e.respondWith((async () => {
      const dados = await e.request.formData();
      const arquivos = dados.getAll("arquivos").filter((f) => f instanceof File);
      await guardarRecebidos(arquivos);
      return Response.redirect("./?compartilhado=1", 303);
    })());
    return;
  }
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // rede primeiro: com internet pega a versão nova e atualiza o cache; sem internet usa a cópia
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        if (resp.ok) { const copia = resp.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
        return resp;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("index.html")))
  );
});
