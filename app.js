// Listenkey Player: abre arquivos .lkey e toca a música com as notas e os acordes sincronizados.
import { lerZip } from "./zip.js";
import * as banco from "./banco.js";
import { lerAcorde, voicing, grau, nomeTom, acordeEm } from "./teoria.js";
import { ajustarCanvas, desenharPianoRoll, desenharBraco, desenharBateria, desenharAcorde, desenharProgresso } from "./telas.js";
import { iniciarApoio } from "./apoio.js";

export const VERSAO = "0.1.0";
const FORMATO_VERSAO = 1; // maior versão do .lkey que este Player sabe ler

const INSTRUMENTOS = {
  piano: { nome: "Piano", cor: "#3BB8F0" },
  guitarra: { nome: "Guitarra", cor: "#FF4D5A" },
  baixo: { nome: "Baixo", cor: "#22A06B" },
  bateria: { nome: "Bateria", cor: "#FF5FA8" },
  metais: { nome: "Metais", cor: "#B8C0CC" },
  cordas: { nome: "Cordas", cor: "#E2B84A" },
};
const NOMES_FAIXA = { ...Object.fromEntries(Object.entries(INSTRUMENTOS).map(([k, v]) => [k, v.nome])), voz: "Voz", outros: "Outros" };
const corDe = (id) => INSTRUMENTOS[id]?.cor ?? "#3BB8F0";

const $ = (id) => document.getElementById(id);
const pref = {
  get(k, padrao) { const v = localStorage.getItem("lkp." + k); return v === null ? padrao : JSON.parse(v); },
  set(k, v) { localStorage.setItem("lkp." + k, JSON.stringify(v)); },
};

function aplicarTema(id) {
  const cor = corDe(id);
  document.documentElement.style.setProperty("--destaque", cor);
  document.querySelector('meta[name="theme-color"]').content = "#121212";
}

const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

// ======================================================================= biblioteca

let itens = [];

async function mostrarBiblioteca() {
  itens = await banco.listar();
  desenharLista();
}

function desenharLista() {
  const termo = $("busca").value.trim().toLowerCase();
  const filtrados = itens.filter((i) => !termo || `${i.titulo} ${i.artista ?? ""}`.toLowerCase().includes(termo));
  const ul = $("lista");
  ul.innerHTML = "";
  $("vazio").hidden = itens.length > 0;
  $("busca").parentElement.hidden = itens.length === 0;
  for (const it of filtrados) {
    const li = document.createElement("li");
    li.className = "item";
    const trilhas = it.trilhas.map((t) => INSTRUMENTOS[t]?.nome ?? t).join(", ");
    li.innerHTML = `
      <button class="item-abrir">
        <span class="item-cor" style="background:${corDe(it.trilhaPadrao)}"></span>
        <span class="item-txt"><span class="item-titulo"></span><span class="item-sub"></span><span class="item-info"></span></span>
      </button>
      <button class="btn-icone item-lixo" aria-label="Tirar da lista"><svg><use href="#i-lixeira"/></svg></button>`;
    li.querySelector(".item-titulo").textContent = it.titulo;
    li.querySelector(".item-sub").textContent = it.artista || "";
    li.querySelector(".item-info").textContent =
      [it.tom, it.bpm ? `${Math.round(it.bpm)} BPM` : "", fmt(it.duracao), trilhas, it.temVideo ? "vídeo" : ""].filter(Boolean).join(" · ");
    li.querySelector(".item-abrir").onclick = () => abrirMusica(it.id);
    li.querySelector(".item-lixo").onclick = () => pedirRemocao(it);
    ul.appendChild(li);
  }
  if (itens.length && !filtrados.length) ul.innerHTML = `<li class="nada">Nada encontrado.</li>`;
}

function pedirRemocao(it) {
  const dlg = $("dlg-remover");
  $("remover-nome").textContent = it.titulo;
  $("remover-sim").onclick = async () => { dlg.close(); await banco.remover(it.id); mostrarBiblioteca(); };
  $("remover-nao").onclick = () => dlg.close();
  dlg.showModal();
}

function avisar(msg, erro = false) {
  const el = $("aviso-bib");
  el.textContent = msg;
  el.classList.toggle("erro", erro);
  el.hidden = !msg;
  clearTimeout(avisar.t);
  if (msg) avisar.t = setTimeout(() => (el.hidden = true), 7000);
}

function carregando(msg) {
  $("carregando").hidden = !msg;
  if (msg) $("carregando-txt").textContent = msg;
}

/** Lê um .lkey e guarda no aparelho. Devolve o id ou lança um erro com mensagem simples. */
async function importarArquivo(arq) {
  let zip;
  try { zip = await lerZip(arq); } catch { throw new Error(`"${arq.name}" não é um arquivo .lkey válido.`); }
  const manifest = await zip.json("manifest.json").catch(() => null);
  if (!manifest || manifest.format !== "listenkey") throw new Error(`"${arq.name}" não é um arquivo .lkey válido.`);
  if ((manifest.format_version ?? 0) > FORMATO_VERSAO)
    throw new Error(`"${arq.name}" foi feito por uma versão mais nova do Listenkey. Atualize o Player (feche e abra de novo com internet).`);
  const analysis = await zip.json("analysis.json");
  const audio = manifest.media?.audio ? await zip.blob(manifest.media.audio, "audio/mp4") : null;
  if (!analysis || !audio) throw new Error(`"${arq.name}" está incompleto (sem análise ou sem áudio).`);
  const video = manifest.media?.video ? await zip.blob(manifest.media.video, "video/mp4") : null;
  const stems = {};
  for (const [nome, caminho] of Object.entries(manifest.stems ?? {})) {
    const b = await zip.blob(caminho, "audio/mp4");
    if (b) stems[nome] = b;
  }
  const trilhas = (manifest.tracks ?? []).map((t) => t.id)
    .filter((id) => analysis.tracks?.[id]?.notes?.length || analysis.tracks?.[id]?.hits?.length);
  const id = `${manifest.title}|${manifest.created_at ?? ""}|${manifest.duration}`;
  const agora = Date.now();
  const item = {
    id, titulo: manifest.title || arq.name.replace(/\.lkey$/i, ""), artista: manifest.artist || "",
    tom: nomeTom(analysis.key), bpm: analysis.bpm, duracao: manifest.duration ?? analysis.duration,
    trilhas, trilhaPadrao: trilhas.includes(manifest.default_track) ? manifest.default_track : trilhas[0],
    temVideo: !!video, adicionado: agora, ultimoAcesso: agora,
  };
  await banco.guardar(item, { manifest, analysis, audio, video, stems });
  return id;
}

async function importar(arquivos) {
  arquivos = [...arquivos];
  if (!arquivos.length) return;
  navigator.storage?.persist?.().catch(() => {});
  const ok = [], erros = [];
  for (const [i, arq] of arquivos.entries()) {
    carregando(arquivos.length > 1 ? `Abrindo ${i + 1} de ${arquivos.length}...` : "Abrindo a música...");
    try { ok.push(await importarArquivo(arq)); }
    catch (e) {
      erros.push(e.name === "QuotaExceededError" ? "Sem espaço no aparelho para guardar a música." : e.message);
    }
  }
  carregando(null);
  await mostrarBiblioteca();
  if (erros.length) avisar(erros.join(" "), true);
  else if (ok.length > 1) avisar(`${ok.length} músicas adicionadas.`);
  if (ok.length === 1 && !erros.length) abrirMusica(ok[0]);
}

// ======================================================================= tocador

const audio = $("audio"), video = $("video");
let musica = null;     // { item, analysis, manifest, urls[] }
let trilha = null;     // id da trilha mostrada
let vistaTeclado = false; // guitarra/baixo no piano roll em vez do braço
let janela = pref.get("janela", 3); // segundos de notas visíveis
let velocidade = [0.5, 0.75, 1, 1.25].includes(pref.get("velocidade", 1)) ? pref.get("velocidade", 1) : 1;
let lacoTam = pref.get("lacoTam", 10);
let laco = null;       // { ini, fim }
let stems = {};        // nome -> <audio>
let mixer = {};        // nome -> volume 0..1
let modoFaixas = false;
let ultimoAcorde = -2;

async function abrirMusica(id) {
  carregando("Abrindo a música...");
  try {
    const c = await banco.carregar(id);
    if (!c) throw new Error();
    const item = itens.find((i) => i.id === id) ?? (await banco.listar()).find((i) => i.id === id);
    await banco.marcarAcesso(id);
    fecharMusica(false);
    const urls = [];
    const url = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
    musica = { item, analysis: c.analysis, manifest: c.manifest, urls };
    audio.src = url(c.audio);
    $("video-box").hidden = !c.video;
    if (c.video) video.src = url(c.video);
    stems = {}; mixer = {}; modoFaixas = false;
    $("faixas-audio").innerHTML = "";
    for (const [nome, blob] of Object.entries(c.stems ?? {})) {
      const a = document.createElement("audio");
      a.preload = "auto"; a.src = url(blob);
      $("faixas-audio").appendChild(a);
      stems[nome] = a; mixer[nome] = 1;
    }
    $("btn-mixer").hidden = !Object.keys(stems).length;
    laco = null;
    aplicarVelocidade();
    $("toc-titulo").textContent = item.titulo;
    $("toc-sub").textContent = [item.artista, item.tom, item.bpm ? `${Math.round(item.bpm)} BPM` : ""].filter(Boolean).join(" · ");
    $("t-total").textContent = fmt(item.duracao);
    montarInstrumentos();
    montarFaixaAcordes();
    trocarTrilha(item.trilhaPadrao);
    $("biblioteca").hidden = true;
    $("tocador").hidden = false;
    if (history.state?.tela !== "tocador") history.pushState({ tela: "tocador" }, "");
    mostrarBarra();
    requestAnimationFrame(quadro);
  } catch {
    avisar("Não deu para abrir essa música. Tente abrir o arquivo .lkey de novo.", true);
  } finally { carregando(null); }
}

function fecharMusica(voltarLista = true) {
  if (musica) {
    pausar();
    for (const u of musica.urls) URL.revokeObjectURL(u);
    audio.removeAttribute("src"); video.removeAttribute("src"); audio.load(); video.load();
    for (const a of Object.values(stems)) { a.pause(); a.removeAttribute("src"); }
    stems = {};
    musica = null;
  }
  if (voltarLista) {
    $("tocador").hidden = true;
    $("biblioteca").hidden = false;
    mostrarBiblioteca();
  }
}

function montarInstrumentos() {
  const box = $("instrumentos");
  box.innerHTML = "";
  for (const id of musica.item.trilhas) {
    const b = document.createElement("button");
    b.className = "chip";
    b.dataset.trilha = id;
    b.style.setProperty("--c", corDe(id));
    b.textContent = INSTRUMENTOS[id]?.nome ?? id;
    if (musica.analysis.tracks[id]?.experimental) b.title = "Experimental";
    b.onclick = () => trocarTrilha(id);
    box.appendChild(b);
  }
}

function trocarTrilha(id) {
  trilha = id;
  deslocOitava = 0;
  aplicarTema(id);
  document.querySelectorAll("#instrumentos .chip").forEach((b) => b.classList.toggle("on", b.dataset.trilha === id));
  const temBraco = id === "guitarra" || id === "baixo";
  $("btn-vista").hidden = !temBraco;
  atualizarBotaoVista();
  ultimoAcorde = -2; // redesenha o acorde na cor nova
}

function atualizarBotaoVista() {
  $("btn-vista").querySelector("use").setAttribute("href", vistaTeclado ? "#i-braco" : "#i-teclado");
  $("btn-vista").setAttribute("aria-label", vistaTeclado ? "Mostrar o braço" : "Mostrar no teclado");
}

function montarFaixaAcordes() {
  const box = $("faixa-acordes");
  box.innerHTML = "";
  musica.analysis.chords.forEach((c, i) => {
    if (c.chord === "N") return;
    const b = document.createElement("button");
    b.className = "ac";
    b.dataset.i = i;
    b.textContent = c.name;
    b.onclick = () => buscar(c.start_time);
    box.appendChild(b);
  });
}

// ----------------------------------------------------------------- áudio

const relogio = () => (modoFaixas ? Object.values(stems)[0] : audio);
const tempoAtual = () => relogio().currentTime || 0;
const tocando = () => !relogio().paused;
const elementos = () => [audio, ...Object.values(stems)];

function aplicarVelocidade() {
  for (const el of [...elementos(), video]) { el.preservesPitch = true; el.playbackRate = velocidade; }
  document.querySelectorAll(".vel").forEach((b) => b.classList.toggle("on", Number(b.dataset.vel) === velocidade));
}

function aplicarMixer() {
  const tudoNormal = Object.values(mixer).every((v) => v === 1);
  const novoModo = !tudoNormal && Object.keys(stems).length > 0;
  const t = tempoAtual(), estava = tocando();
  if (novoModo !== modoFaixas) {
    for (const el of elementos()) el.pause();
    modoFaixas = novoModo;
    for (const el of elementos()) el.currentTime = t;
    if (estava) tocar();
  }
  for (const [nome, el] of Object.entries(stems)) el.volume = mixer[nome];
  $("btn-mixer").classList.toggle("on", modoFaixas);
}

async function tocar() {
  if (!musica) return;
  if (tempoAtual() >= (musica.item.duracao || audio.duration) - 0.05) buscar(0);
  const els = modoFaixas ? Object.values(stems) : [audio];
  try { await Promise.all(els.map((e) => e.play())); } catch { /* o navegador pede um toque antes */ }
  if (!video.hidden && video.src) video.play().catch(() => {});
  atualizarPlay();
  pedirTelaAcesa();
}

function pausar() {
  for (const el of elementos()) el.pause();
  video.pause();
  atualizarPlay();
  soltarTelaAcesa();
}

function buscar(t) {
  if (!musica) return;
  t = Math.max(0, Math.min(t, (musica.item.duracao || 0) - 0.05));
  for (const el of elementos()) el.currentTime = t;
  if (video.src) video.currentTime = t;
  if (laco && (t < laco.ini - 0.01 || t > laco.fim)) laco = null, atualizarLaco();
  ultimoAcorde = -2;
}

function atualizarPlay() {
  const play = tocando();
  $("btn-play").querySelector("use").setAttribute("href", play ? "#i-pause" : "#i-play");
  $("btn-play").setAttribute("aria-label", play ? "Pausar" : "Tocar");
  if (play) agendarEsconder(); else mostrarBarra(false);
}
audio.addEventListener("ended", () => { if (!modoFaixas) atualizarPlay(); });

// tela sempre acesa enquanto toca
let travaTela = null;
async function pedirTelaAcesa() {
  try { if (!travaTela && "wakeLock" in navigator) { travaTela = await navigator.wakeLock.request("screen"); travaTela.addEventListener("release", () => (travaTela = null)); } } catch { /* sem suporte */ }
}
function soltarTelaAcesa() { travaTela?.release().catch(() => {}); travaTela = null; }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && musica && tocando()) pedirTelaAcesa(); });

// ----------------------------------------------------------------- quadro a quadro

let ultimaSincronia = 0;

function quadro(agora) {
  if (!musica || $("tocador").hidden) return;
  const t = tempoAtual();
  if (laco && tocando() && t >= laco.fim) buscar(laco.ini);

  // mantém faixas separadas e vídeo juntos do relógio
  if (agora - ultimaSincronia > 300) {
    ultimaSincronia = agora;
    const mestre = relogio();
    if (modoFaixas) for (const el of Object.values(stems)) {
      if (el !== mestre && Math.abs(el.currentTime - mestre.currentTime) > 0.06) el.currentTime = mestre.currentTime;
    }
    if (video.src && !$("video-box").hidden) {
      if (Math.abs(video.currentTime - t) > 0.15) video.currentTime = t;
      if (tocando() && video.paused) video.play().catch(() => {});
      if (!tocando() && !video.paused) video.pause();
    }
    if (!tocando() && !$("btn-play").querySelector("use").getAttribute("href").endsWith("play")) atualizarPlay();
  }

  const cor = corDe(trilha);
  const { ctx, w, h } = ajustarCanvas($("vista"));
  const v = { ctx, w, h, tempo: t, janela, cor };
  const dados = musica.analysis.tracks[trilha] ?? {};
  const deitado = innerWidth > innerHeight;
  if (trilha === "bateria") desenharBateria(v, dados.hits ?? []);
  else if ((trilha === "guitarra" || trilha === "baixo") && !vistaTeclado) desenharBraco(v, dados.notes ?? [], trilha);
  else {
    const notas = dados.notes ?? [];
    const [lo, hi] = faixaTeclas(notas, deitado && w >= 700, w);
    desenharPianoRoll(v, notas, lo, hi);
  }
  mostrarOitavas(trilha !== "bateria" && !((trilha === "guitarra" || trilha === "baixo") && !vistaTeclado) && !(deitado && w >= 700));
  const p = ajustarCanvas($("progresso"));
  desenharProgresso(p.ctx, p.w, p.h, t, musica.item.duracao, musica.analysis.chords, cor, laco);
  $("t-agora").textContent = fmt(t);
  atualizarAcorde(t, cor);
  requestAnimationFrame(quadro);
}

// Celular em pé: só algumas oitavas, ajustadas às notas da trilha; < > muda a oitava.
let deslocOitava = 0;
let faixaAtual = [21, 108];
function faixaTeclas(notas, inteiro, w) {
  if (inteiro) return (faixaAtual = [21, 108]);
  const oitavas = w >= 560 ? 4 : 3;
  const larg = oitavas * 12 - 1;
  let lo = melhorInicio(notas, oitavas);
  lo = Math.max(21, Math.min(108 - larg, lo + deslocOitava * 12));
  return (faixaAtual = [lo, Math.min(108, lo + larg)]);
}

// Dó inicial que deixa o maior número de notas da trilha dentro da janela de oitavas.
const cacheInicio = new WeakMap();
function melhorInicio(notas, oitavas) {
  const chave = cacheInicio.get(notas);
  if (chave?.[oitavas] !== undefined) return chave[oitavas];
  let melhor = 48, maior = -1;
  for (let lo = 24; lo + oitavas * 12 - 1 <= 108; lo += 12) {
    let n = 0;
    for (const x of notas) if (x.pitch >= lo && x.pitch < lo + oitavas * 12) n++;
    if (n > maior) { maior = n; melhor = lo; }
  }
  cacheInicio.set(notas, { ...chave, [oitavas]: melhor });
  return melhor;
}
function nomeNota(p) { return ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"][p % 12] + (Math.floor(p / 12) - 1); }
function mostrarOitavas(sim) {
  $("oitavas").hidden = !sim;
  if (sim) $("oit-txt").textContent = `${nomeNota(faixaAtual[0])} – ${nomeNota(faixaAtual[1])}`;
}
$("oit-menos").onclick = () => { if (faixaAtual[0] > 21) deslocOitava--; };
$("oit-mais").onclick = () => { if (faixaAtual[1] < 108) deslocOitava++; };
for (const id of ["oit-menos", "oit-mais"]) $(id).addEventListener("pointerdown", (e) => e.stopPropagation());


function atualizarAcorde(t, cor) {
  const acordes = musica.analysis.chords;
  const i = acordeEm(acordes, t);
  if (i === ultimoAcorde) return;
  ultimoAcorde = i;
  const atual = i >= 0 ? acordes[i] : null;
  const partes = atual ? lerAcorde(atual.chord) : null;
  $("acorde-nome").textContent = atual?.name ?? "—";
  const key = musica.analysis.key;
  $("acorde-info").textContent = partes ? `${grau(partes, key?.tonic, key?.mode)} · ${partes.qualidade}${partes.baixo !== partes.raiz ? ` · baixo em ${partes.baixo}` : ""}` : "";
  const prox = acordes.slice(i + 1).find((c) => c.chord !== "N" && c.name !== atual?.name);
  $("acorde-prox").textContent = prox?.name ?? "—";
  const k = ajustarCanvas($("acorde-teclado"));
  desenharAcorde(k.ctx, k.w, k.h, partes ? voicing(partes) : [], cor);
  // faixa de acordes: marca o atual e rola até ele (rolagem feita pelo app, sem "smooth")
  const box = $("faixa-acordes");
  box.querySelectorAll(".ac.atual").forEach((b) => b.classList.remove("atual"));
  const chip = box.querySelector(`.ac[data-i="${i}"]`);
  if (chip) {
    chip.classList.add("atual");
    rolarFaixa(chip.offsetLeft - box.clientWidth * 0.3);
  }
}

let alvoFaixa = 0, rolandoFaixa = false;
function rolarFaixa(alvo) {
  alvoFaixa = Math.max(0, alvo);
  if (rolandoFaixa) return;
  rolandoFaixa = true;
  const box = $("faixa-acordes");
  let pos = box.scrollLeft;
  const passo = () => {
    pos += (alvoFaixa - pos) * 0.2;
    if (Math.abs(alvoFaixa - pos) < 0.5) pos = alvoFaixa;
    box.scrollLeft = Math.round(pos);
    if (pos !== alvoFaixa) requestAnimationFrame(passo); else rolandoFaixa = false;
  };
  requestAnimationFrame(passo);
}

// ----------------------------------------------------------------- barra flutuante

const barra = $("barra");
let timerBarra = 0;

function mostrarBarra(esconderDepois = true) {
  barra.classList.remove("escondida");
  $("puxador").classList.remove("visivel");
  if (esconderDepois) agendarEsconder(); else clearTimeout(timerBarra);
}
function esconderBarra() {
  if (!tocando()) return; // parado, a barra fica: é nela que está o play
  barra.classList.add("escondida");
  $("puxador").classList.add("visivel");
}
function agendarEsconder() {
  clearTimeout(timerBarra);
  timerBarra = setTimeout(esconderBarra, 4000);
}
barra.addEventListener("pointerdown", () => mostrarBarra());

// Toque curto na tela mostra/esconde a barra na hora; pinça muda quantos segundos de notas aparecem.
const toques = new Map();
let pinca = null;
function prepararToque(el) {
  el.addEventListener("pointerdown", (e) => {
    toques.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
    if (toques.size === 2) {
      const [a, b] = [...toques.values()];
      pinca = { d0: Math.hypot(a.x - b.x, a.y - b.y), janela0: janela };
    }
  });
  el.addEventListener("pointermove", (e) => {
    const p = toques.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (pinca && toques.size === 2) {
      const [a, b] = [...toques.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinca.d0 > 10) mudarJanela(pinca.janela0 * (pinca.d0 / d));
    }
  });
  const fim = (e) => {
    const p = toques.get(e.pointerId);
    toques.delete(e.pointerId);
    if (!p) return;
    if (pinca) { if (toques.size === 0) pinca = null; return; }
    const curto = performance.now() - p.t0 < 500 && Math.hypot(p.x - p.x0, p.y - p.y0) < 12;
    if (curto && e.type === "pointerup") {
      if (barra.classList.contains("escondida")) mostrarBarra();
      else if (tocando()) { clearTimeout(timerBarra); esconderBarra(); }
    }
  };
  el.addEventListener("pointerup", fim);
  el.addEventListener("pointercancel", fim);
}
prepararToque($("palco"));
prepararToque(document.querySelector(".monitor"));
$("palco").addEventListener("wheel", (e) => { e.preventDefault(); mudarJanela(janela * (e.deltaY > 0 ? 1.1 : 1 / 1.1)); }, { passive: false });

function mudarJanela(v) {
  janela = Math.min(10, Math.max(1, v));
  pref.set("janela", janela);
  const av = $("zoom-aviso");
  av.textContent = `${janela.toFixed(1).replace(".", ",")} s na tela`;
  av.hidden = false;
  clearTimeout(mudarJanela.t);
  mudarJanela.t = setTimeout(() => (av.hidden = true), 900);
}

// barra de progresso: tocar/arrastar para ir a um ponto
{
  const prog = $("progresso");
  let arrastando = false;
  const ir = (e) => { const r = prog.getBoundingClientRect(); buscar(((e.clientX - r.left) / r.width) * musica.item.duracao); };
  prog.addEventListener("pointerdown", (e) => { if (!musica) return; arrastando = true; prog.setPointerCapture(e.pointerId); ir(e); });
  prog.addEventListener("pointermove", (e) => { if (arrastando) ir(e); });
  prog.addEventListener("pointerup", () => (arrastando = false));
  prog.addEventListener("pointercancel", () => (arrastando = false));
}

// botões
$("btn-play").onclick = () => (tocando() ? pausar() : tocar());
$("btn-tras").onclick = () => buscar(tempoAtual() - 5);
$("btn-frente").onclick = () => buscar(tempoAtual() + 5);
$("btn-inicio").onclick = () => buscar(laco ? laco.ini : 0);
document.querySelectorAll(".vel").forEach((b) => (b.onclick = () => {
  velocidade = Number(b.dataset.vel);
  pref.set("velocidade", velocidade);
  aplicarVelocidade();
}));
$("btn-laco").onclick = () => {
  if (laco) laco = null;
  else { const t = tempoAtual(); laco = { ini: t, fim: Math.min(t + lacoTam, musica.item.duracao) }; }
  atualizarLaco();
};
$("laco-tam").onclick = () => {
  lacoTam = { 5: 10, 10: 15, 15: 5 }[lacoTam] ?? 10;
  pref.set("lacoTam", lacoTam);
  if (laco) laco.fim = Math.min(laco.ini + lacoTam, musica.item.duracao);
  atualizarLaco();
};
function atualizarLaco() {
  $("btn-laco").classList.toggle("on", !!laco);
  $("laco-tam").textContent = `${lacoTam} s`;
}
$("btn-vista").onclick = () => { vistaTeclado = !vistaTeclado; atualizarBotaoVista(); };
$("btn-voltar").onclick = () => history.back();
window.addEventListener("popstate", () => { if (!$("tocador").hidden) fecharMusica(); });

// teclado do computador
document.addEventListener("keydown", (e) => {
  if (!musica || $("tocador").hidden || e.target.tagName === "INPUT" || document.querySelector("dialog[open]")) return;
  if (e.code === "Space") { e.preventDefault(); tocando() ? pausar() : tocar(); }
  else if (e.code === "ArrowLeft") buscar(tempoAtual() - 5);
  else if (e.code === "ArrowRight") buscar(tempoAtual() + 5);
  else if (e.code === "Home") buscar(0);
  else return;
  mostrarBarra();
});

// mixer
$("btn-mixer").onclick = () => { montarMixer(); $("dlg-mixer").showModal(); };
$("mixer-fechar").onclick = () => $("dlg-mixer").close();
$("mixer-zerar").onclick = () => { for (const k in mixer) mixer[k] = 1; aplicarMixer(); montarMixer(); };
function montarMixer() {
  const box = $("mixer-linhas");
  box.innerHTML = "";
  for (const nome of Object.keys(stems)) {
    const linha = document.createElement("div");
    linha.className = "mixer-linha";
    linha.innerHTML = `<button class="mx-liga"></button><span class="mx-nome"></span><input type="range" min="0" max="100" step="1" />`;
    const liga = linha.querySelector(".mx-liga"), vol = linha.querySelector("input");
    linha.querySelector(".mx-nome").textContent = NOMES_FAIXA[nome] ?? nome;
    linha.style.setProperty("--c", corDe(nome));
    const atualizar = () => {
      liga.classList.toggle("on", mixer[nome] > 0);
      liga.textContent = mixer[nome] > 0 ? "Ligado" : "Desligado";
      vol.value = Math.round(mixer[nome] * 100);
    };
    liga.onclick = () => { mixer[nome] = mixer[nome] > 0 ? 0 : 1; aplicarMixer(); atualizar(); };
    vol.oninput = () => { mixer[nome] = vol.value / 100; aplicarMixer(); atualizar(); };
    atualizar();
    box.appendChild(linha);
  }
}

// ======================================================================= entrada de arquivos

$("arquivo").onchange = (e) => { importar(e.target.files); e.target.value = ""; };
$("busca").oninput = desenharLista;

// arrastar e soltar no computador
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer?.files?.length) importar(e.dataTransfer.files); });

// duplo clique no .lkey (Chrome/Edge no computador, app instalado)
if ("launchQueue" in window) {
  window.launchQueue.setConsumer(async (params) => {
    if (!params.files?.length) return;
    const arquivos = await Promise.all(params.files.map((h) => h.getFile()));
    importar(arquivos);
  });
}

async function verRecebidos() {
  const recebidos = await banco.pegarRecebidos().catch(() => []);
  if (recebidos.length) importar(recebidos.map((r) => new File([r.blob], r.nome)));
  if (location.search.includes("compartilhado")) history.replaceState(null, "", location.pathname);
}

// ======================================================================= início

if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
iniciarApoio(VERSAO);
aplicarVelocidade();
atualizarLaco();
history.replaceState({ tela: "biblioteca" }, "");
mostrarBiblioteca().then(verRecebidos);
