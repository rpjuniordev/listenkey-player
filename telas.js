// Desenhos em canvas: piano roll, braço (guitarra/baixo), grade de bateria,
// desenho do acorde no teclado e barra de progresso. Mesmo visual do Listenkey Editor.

export const ehPreta = (p) => [1, 3, 6, 8, 10].includes(p % 12);

export function ajustarCanvas(c) {
  const dpr = window.devicePixelRatio || 1;
  const r = c.getBoundingClientRect();
  if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) {
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
  }
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: r.width, h: r.height };
}

/** Clareia (+) ou escurece (-) uma cor #rrggbb. */
export function tom(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(Math.min(255, Math.max(0, amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ------------------------------------------------------------------ piano roll

/** Extensão de teclas para a trilha: de Dó a Si, cobrindo as notas, com no mínimo 2 oitavas. */
export function extensao(notas) {
  if (!notas?.length) return [48, 83];
  let lo = 127, hi = 0;
  for (const n of notas) { if (n.pitch < lo) lo = n.pitch; if (n.pitch > hi) hi = n.pitch; }
  lo = Math.max(21, lo - (lo % 12));
  hi = Math.min(108, hi + (11 - (hi % 12)));
  while (hi - lo < 23) { if (lo > 21) lo = Math.max(21, lo - 12); else hi = Math.min(108, hi + 12); if (lo === 21 && hi === 108) break; }
  return [lo, hi];
}

function geometria(w, lo, hi) {
  let brancas = 0;
  for (let p = lo; p <= hi; p++) if (!ehPreta(p)) brancas++;
  const ww = w / brancas;
  const x = [], larg = [];
  let b = 0;
  for (let p = lo; p <= hi; p++) {
    if (ehPreta(p)) { x[p] = b * ww - ww * 0.3; larg[p] = ww * 0.6; }
    else { x[p] = b * ww; larg[p] = ww; b++; }
  }
  return { x, larg, ww };
}

export function desenharPianoRoll(v, notas, lo = 21, hi = 108) {
  const { ctx, w, h, tempo, janela, cor } = v;
  const tecladoH = Math.min(110, h * 0.3);
  const rollH = h - tecladoH;
  const { x, larg, ww } = geometria(w, lo, hi);
  const pxPorSeg = rollH / janela;

  ctx.fillStyle = "#0b0f14";
  ctx.fillRect(0, 0, w, rollH);
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  for (let p = lo; p <= hi; p++) if (p % 12 === 0) { ctx.beginPath(); ctx.moveTo(x[p], 0); ctx.lineTo(x[p], rollH); ctx.stroke(); }

  const ativas = new Set();
  ctx.fillStyle = cor;
  for (const n of notas) {
    if (n.end < tempo || n.start > tempo + janela || n.pitch < lo || n.pitch > hi) continue;
    if (n.start <= tempo) ativas.add(n.pitch);
    const y1 = rollH - (n.start - tempo) * pxPorSeg;
    const y0 = rollH - (n.end - tempo) * pxPorSeg;
    ctx.globalAlpha = 0.45 + 0.55 * (n.velocity / 127);
    const topo = Math.max(0, y0), base = Math.min(rollH, Math.max(y1, y0 + 5));
    ctx.beginPath();
    ctx.roundRect(x[n.pitch] + 1, topo, larg[n.pitch] - 2, base - topo, 3);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const pretaH = tecladoH * 0.62;
  for (let p = lo; p <= hi; p++) {
    if (ehPreta(p)) continue;
    const x0 = x[p], kw = larg[p], on = ativas.has(p);
    const g = ctx.createLinearGradient(0, rollH, 0, rollH + tecladoH);
    if (on) { g.addColorStop(0, cor); g.addColorStop(1, tom(cor, -0.35)); }
    else { g.addColorStop(0, "#f2f2f2"); g.addColorStop(0.85, "#ffffff"); g.addColorStop(1, "#cfcfcf"); }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(x0 + 0.5, rollH, kw - 1, tecladoH - 1, [0, 0, 4, 4]); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(x0 + kw - 1, rollH, 1, tecladoH - 2);
    ctx.fillStyle = on ? "rgba(0,0,0,0.25)" : "rgba(0,0,0,0.12)";
    ctx.fillRect(x0 + 1, rollH + tecladoH - 7, kw - 2, 6);
    if (p % 12 === 0 && ww >= 14) { // nome do Dó quando há espaço (teclado ajustado)
      ctx.fillStyle = on ? "#000" : "#7a7f86";
      ctx.font = `600 ${Math.round(Math.min(11, ww * 0.45))}px Poppins, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(`C${p / 12 - 1}`, x0 + kw / 2, rollH + tecladoH - 11);
      ctx.textAlign = "left";
    }
  }
  const sombra = ctx.createLinearGradient(0, rollH, 0, rollH + 10);
  sombra.addColorStop(0, "rgba(0,0,0,0.55)"); sombra.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sombra; ctx.fillRect(0, rollH, w, 10);
  for (let p = lo; p <= hi; p++) {
    if (!ehPreta(p)) continue;
    const x0 = x[p], kw = larg[p], on = ativas.has(p);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x0 + 2, rollH, kw, pretaH + 3);
    const g = ctx.createLinearGradient(x0, 0, x0 + kw, 0);
    if (on) { g.addColorStop(0, tom(cor, -0.3)); g.addColorStop(0.5, cor); g.addColorStop(1, tom(cor, -0.4)); }
    else { g.addColorStop(0, "#050505"); g.addColorStop(0.45, "#2c2c2c"); g.addColorStop(1, "#000"); }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(x0, rollH, kw, pretaH, [0, 0, 3, 3]); ctx.fill();
    ctx.fillStyle = on ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.18)";
    ctx.fillRect(x0 + kw * 0.2, rollH + pretaH - 8, kw * 0.6, 5);
  }
}

// ------------------------------------------------------------------ braço (guitarra / baixo)

const AFINACOES = { guitarra: [64, 59, 55, 50, 45, 40], baixo: [43, 38, 33, 28] };
const TRASTES = 22;
const cachePos = new WeakMap();

// Escolhe a corda de cada nota: a casa mais baixa numa corda livre naquele momento.
function posicionar(notas, cordas) {
  const pronto = cachePos.get(notas);
  if (pronto) return pronto;
  const ocupada = cordas.map(() => -1);
  const saida = [];
  for (const n of [...notas].sort((a, b) => a.start - b.start)) {
    let melhor = null;
    cordas.forEach((solta, s) => {
      const casa = n.pitch - solta;
      if (casa < 0 || casa > TRASTES || ocupada[s] > n.start + 0.02) return;
      if (!melhor || casa < melhor[1]) melhor = [s, casa];
    });
    if (!melhor) continue;
    ocupada[melhor[0]] = n.end;
    saida.push({ n, s: melhor[0], casa: melhor[1] });
  }
  cachePos.set(notas, saida);
  return saida;
}

export function desenharBraco(v, notas, instrumento) {
  const { ctx, w, h, tempo, cor } = v;
  const cordas = AFINACOES[instrumento] ?? AFINACOES.guitarra;
  const pos = posicionar(notas, cordas);
  const tabH = h * 0.45, bracoY = tabH + 6, bracoH = h - bracoY;

  ctx.fillStyle = "#0b0f14";
  ctx.fillRect(0, 0, w, tabH);
  const janela = Math.min(v.janela * 1.5, 8), playX = Math.min(70, w * 0.12);
  const pxPorSeg = (w - playX) / janela;
  const linhaH = tabH / cordas.length;
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  cordas.forEach((_, i) => { ctx.beginPath(); ctx.moveTo(0, (i + 0.5) * linhaH); ctx.lineTo(w, (i + 0.5) * linhaH); ctx.stroke(); });
  const barraH = Math.max(12, linhaH * 0.86);
  ctx.font = `700 ${Math.round(Math.min(14, barraH * 0.8))}px "Roboto Mono", monospace`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  for (const p of pos) {
    const x0 = playX + (p.n.start - tempo) * pxPorSeg, x1 = playX + (p.n.end - tempo) * pxPorSeg;
    if (x1 < 0 || x0 > w) continue;
    const y = (p.s + 0.5) * linhaH;
    const agora = p.n.start <= tempo && p.n.end >= tempo;
    ctx.fillStyle = cor;
    ctx.globalAlpha = agora ? 1 : 0.6;
    ctx.beginPath(); ctx.roundRect(x0, y - barraH / 2, Math.max(barraH, x1 - x0), barraH, 4); ctx.fill();
    ctx.globalAlpha = 1;
    const bx = Math.min(Math.max(x0, 2), Math.max(x0, x1 - barraH));
    ctx.fillStyle = agora ? "#fff" : "#0b0f14";
    ctx.beginPath(); ctx.roundRect(bx + 1, y - barraH / 2 + 1, barraH - 2, barraH - 2, 3); ctx.fill();
    ctx.fillStyle = agora ? "#000" : "#fff";
    ctx.fillText(String(p.casa), bx + barraH / 2, y + 1);
  }
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.fillRect(playX, 0, 2, tabH);

  const pestanaX = 34, casaW = (w - pestanaX - 10) / TRASTES, vao = bracoH / (cordas.length + 1);
  const fy = (s) => bracoY + (s + 1) * vao;
  ctx.fillStyle = "#2a1d14";
  ctx.fillRect(0, bracoY, w, bracoH);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  for (const f of [3, 5, 7, 9, 15, 17, 19, 21]) { ctx.beginPath(); ctx.arc(pestanaX + (f - 0.5) * casaW, bracoY + bracoH / 2, 4, 0, Math.PI * 2); ctx.fill(); }
  for (const dy of [-1, 1]) { ctx.beginPath(); ctx.arc(pestanaX + 11.5 * casaW, bracoY + bracoH / 2 + dy * vao, 4, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = "#c9c9c9";
  for (let f = 0; f <= TRASTES; f++) {
    ctx.lineWidth = f === 0 ? 5 : 1.5;
    ctx.beginPath(); ctx.moveTo(pestanaX + f * casaW, fy(0) - vao * 0.4); ctx.lineTo(pestanaX + f * casaW, fy(cordas.length - 1) + vao * 0.4); ctx.stroke();
  }
  cordas.forEach((_, i) => {
    ctx.strokeStyle = "#e2e2e2"; ctx.lineWidth = 1 + i * 0.45;
    ctx.beginPath(); ctx.moveTo(pestanaX, fy(i)); ctx.lineTo(w - 10, fy(i)); ctx.stroke();
  });
  ctx.lineWidth = 1;
  const r = Math.min(12, vao * 0.48, casaW * 0.45);
  for (const p of pos) {
    const agora = p.n.start <= tempo && p.n.end >= tempo;
    const logo = !agora && p.n.start > tempo && p.n.start - tempo < 0.6;
    if (!agora && !logo) continue;
    const cx = p.casa === 0 ? pestanaX - 14 : pestanaX + (p.casa - 0.5) * casaW;
    ctx.globalAlpha = agora ? 1 : 0.35;
    ctx.fillStyle = cor;
    ctx.shadowColor = cor; ctx.shadowBlur = agora ? 12 : 0;
    ctx.beginPath(); ctx.arc(cx, fy(p.s), r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    if (agora) {
      ctx.fillStyle = "#000";
      ctx.font = `700 ${Math.round(r * 1.1)}px "Roboto Mono", monospace`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(p.casa), cx, fy(p.s) + 1);
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    }
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ bateria

const PECAS = [
  { peca: "prato", rotulo: "PRATO" },
  { peca: "chimbal", rotulo: "CHIMBAL" },
  { peca: "caixa", rotulo: "CAIXA" },
  { peca: "bumbo", rotulo: "BUMBO" },
];
const FOTOS = {};
for (const p of PECAS) { const img = new Image(); img.src = `./kit/${p.peca}.png`; FOTOS[p.peca] = img; }
const fotosProntas = () => PECAS.every((p) => FOTOS[p.peca].complete && FOTOS[p.peca].naturalWidth > 0);

export function desenharBateria(v, batidas) {
  const { ctx, w, h, tempo, cor } = v;
  const janela = Math.min(v.janela * 1.5, 8);
  const kitH = Math.min(120, h * 0.38);
  const gradeH = h - kitH;
  const rotuloW = Math.min(80, w * 0.2), linhaH = gradeH / PECAS.length;
  const playX = rotuloW + (w - rotuloW) * 0.2;
  const pxPorSeg = (w - playX) / janela;
  ctx.fillStyle = "#0b0f14";
  ctx.fillRect(0, 0, w, h);
  PECAS.forEach((r, i) => {
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = "500 12px Poppins, sans-serif";
    ctx.fillText(r.rotulo, 10, i * linhaH + linhaH / 2 + 4);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath(); ctx.moveTo(rotuloW, (i + 1) * linhaH); ctx.lineTo(w, (i + 1) * linhaH); ctx.stroke();
  });
  for (const b of batidas) {
    const xx = playX + (b.time - tempo) * pxPorSeg;
    if (xx < rotuloW || xx > w) continue;
    const linha = PECAS.findIndex((r) => r.peca === b.drum);
    if (linha < 0) continue;
    const perto = Math.abs(b.time - tempo) < 0.08;
    ctx.fillStyle = cor;
    ctx.globalAlpha = perto ? 1 : 0.4 + 0.5 * (b.velocity / 127);
    ctx.fillRect(xx - 6, linha * linhaH + 6, 12, linhaH - 12);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#fff";
  ctx.fillRect(playX, 0, 2, gradeH);

  ctx.fillStyle = "#07090c";
  ctx.fillRect(0, gradeH, w, kitH);
  const padW = w / PECAS.length, rotuloH = 14;
  const comFotos = fotosProntas();
  PECAS.forEach((r, i) => {
    let brilho = 0;
    for (const b of batidas) { // última batida desta peça nos últimos 0,2 s
      if (b.time > tempo) break;
      if (b.drum === r.peca && tempo - b.time < 0.2) brilho = 1 - (tempo - b.time) / 0.2;
    }
    const cx = padW * (i + 0.5);
    ctx.save();
    ctx.shadowColor = cor; ctx.shadowBlur = 24 * brilho;
    if (comFotos) {
      const img = FOTOS[r.peca];
      const k = Math.min(padW * 0.7 / img.naturalWidth, (kitH - rotuloH - 6) / img.naturalHeight) * (1 + 0.05 * brilho);
      const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
      const base = gradeH + kitH - rotuloH - 2;
      ctx.drawImage(img, cx - iw / 2, base - ih, iw, ih);
      if (brilho > 0) {
        ctx.shadowBlur = 0;
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.35 * brilho;
        ctx.drawImage(img, cx - iw / 2, base - ih, iw, ih);
      }
    }
    ctx.restore();
    ctx.fillStyle = brilho > 0 ? cor : "rgba(255,255,255,0.75)";
    ctx.font = "600 10px Poppins, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(r.rotulo, cx, gradeH + kitH - 3);
    ctx.textAlign = "left";
  });
}

// ------------------------------------------------------------------ acorde no teclado

export function desenharAcorde(ctx, w, h, notas, cor) {
  const lo = 48, hi = 83; // C3..B5
  const brancas = [];
  for (let p = lo; p <= hi; p++) if (!ehPreta(p)) brancas.push(p);
  const ww = w / brancas.length;
  const xDe = new Map();
  brancas.forEach((p, i) => xDe.set(p, i * ww));
  ctx.clearRect(0, 0, w, h);
  const on = new Set(notas);
  for (const p of brancas) { ctx.fillStyle = on.has(p) ? cor : "#e8e8e8"; ctx.fillRect(xDe.get(p) + 0.5, 0, ww - 1, h); }
  for (let p = lo; p <= hi; p++) {
    if (!ehPreta(p)) continue;
    ctx.fillStyle = on.has(p) ? cor : "#111";
    ctx.fillRect(xDe.get(p - 1) + ww * 0.68, 0, ww * 0.64, h * 0.6);
  }
}

// ------------------------------------------------------------------ barra de progresso

export function desenharProgresso(ctx, w, h, tempo, duracao, acordes, cor, laco) {
  ctx.clearRect(0, 0, w, h);
  if (!duracao) return;
  const x = (t) => (t / duracao) * w;
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(0, h * 0.42, w, h * 0.16);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  for (const a of acordes) ctx.fillRect(x(a.start_time), h * 0.28, 1, h * 0.44);
  ctx.fillStyle = cor;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(0, h * 0.42, x(tempo), h * 0.16);
  if (laco) { // trecho em laço
    ctx.globalAlpha = 0.28;
    ctx.fillRect(x(laco.ini), 3, Math.max(4, x(laco.fim) - x(laco.ini)), h - 6);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = cor; ctx.lineWidth = 1.5;
    ctx.strokeRect(x(laco.ini), 3, Math.max(4, x(laco.fim) - x(laco.ini)), h - 6);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#e9eef3";
  ctx.beginPath(); ctx.arc(x(tempo), h / 2, Math.min(9, h * 0.3), 0, Math.PI * 2); ctx.fill();
}
