// Biblioteca guardada no aparelho (IndexedDB).
// "musicas": dados leves para a lista (título, artista, tom, BPM, último acesso).
// "conteudo": análise + mídias (áudio, vídeo, faixas separadas), carregado só ao abrir.

const NOME = "listenkey-player", VERSAO = 1;
let dbPromise;

function abrir() {
  dbPromise ??= new Promise((ok, erro) => {
    const r = indexedDB.open(NOME, VERSAO);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore("musicas", { keyPath: "id" });
      db.createObjectStore("conteudo", { keyPath: "id" });
      db.createObjectStore("recebidos", { autoIncrement: true }); // arquivos do "Compartilhar"
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
  return dbPromise;
}

function req(r) { return new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); }); }

async function loja(nome, modo = "readonly") {
  return (await abrir()).transaction(nome, modo).objectStore(nome);
}

export async function listar() {
  const itens = await req((await loja("musicas")).getAll());
  return itens.sort((a, b) => b.ultimoAcesso - a.ultimoAcesso);
}

export async function guardar(item, conteudo) {
  const db = await abrir();
  const tx = db.transaction(["musicas", "conteudo"], "readwrite");
  tx.objectStore("musicas").put(item);
  tx.objectStore("conteudo").put({ id: item.id, ...conteudo });
  await new Promise((ok, erro) => { tx.oncomplete = ok; tx.onerror = () => erro(tx.error); tx.onabort = () => erro(tx.error); });
}

export async function carregar(id) {
  return req((await loja("conteudo")).get(id));
}

export async function marcarAcesso(id) {
  const s = await loja("musicas", "readwrite");
  const item = await req(s.get(id));
  if (item) { item.ultimoAcesso = Date.now(); await req(s.put(item)); }
}

export async function remover(id) {
  const db = await abrir();
  const tx = db.transaction(["musicas", "conteudo"], "readwrite");
  tx.objectStore("musicas").delete(id);
  tx.objectStore("conteudo").delete(id);
  await new Promise((ok, erro) => { tx.oncomplete = ok; tx.onerror = () => erro(tx.error); });
}

/** Arquivos que chegaram pelo "Compartilhar" do Android (gravados pelo sw.js). */
export async function pegarRecebidos() {
  const s = await loja("recebidos", "readwrite");
  const arquivos = await req(s.getAll());
  await req(s.clear());
  return arquivos;
}
