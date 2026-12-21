// Teoria musical para a tela: partes do acorde, desenho no teclado e grau no tom.
// (Mesmas regras do Listenkey Editor, app/src/theory.ts.)

const PC = {
  C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6,
  G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11, Cb: 11,
};
const NOMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

const QUALIDADE = {
  maj: { label: "maior", ivs: [0, 4, 7], menor: false },
  min: { label: "menor", ivs: [0, 3, 7], menor: true },
  "7": { label: "7", ivs: [0, 4, 7, 10], menor: false },
  maj7: { label: "maj7", ivs: [0, 4, 7, 11], menor: false },
  min7: { label: "m7", ivs: [0, 3, 7, 10], menor: true },
  maj6: { label: "6", ivs: [0, 4, 7, 9], menor: false },
  min6: { label: "m6", ivs: [0, 3, 7, 9], menor: true },
  minmaj7: { label: "m(maj7)", ivs: [0, 3, 7, 11], menor: true },
  dim: { label: "dim", ivs: [0, 3, 6], menor: true },
  hdim7: { label: "m7(b5)", ivs: [0, 3, 6, 10], menor: true },
  dim7: { label: "dim7", ivs: [0, 3, 6, 9], menor: true },
  sus4: { label: "sus4", ivs: [0, 5, 7], menor: false },
  sus2: { label: "sus2", ivs: [0, 2, 7], menor: false },
  aug: { label: "aum", ivs: [0, 4, 8], menor: false },
  maj9: { label: "maj9", ivs: [0, 4, 7, 11, 14], menor: false },
  "9": { label: "9", ivs: [0, 4, 7, 10, 14], menor: false },
  min9: { label: "m9", ivs: [0, 3, 7, 10, 14], menor: true },
};

/** "A:min7" ou "C:maj/3" -> partes; null para "N" (sem acorde). */
export function lerAcorde(rotulo) {
  if (!rotulo || rotulo === "N" || rotulo === "X") return null;
  const [raiz, resto = "maj"] = rotulo.split(":");
  const [qual, inv] = resto.split("/");
  const raizPc = PC[raiz];
  if (raizPc === undefined) return null;
  const q = QUALIDADE[qual.replace(/\(.*\)/, "")] ?? QUALIDADE.maj;
  let baixoPc = raizPc;
  if (inv) {
    const passo = { "3": q.menor ? 3 : 4, b3: 3, "5": 7, b7: 10, "7": 11 };
    baixoPc = (raizPc + (passo[inv] ?? 0)) % 12;
  }
  return { raiz, raizPc, qualidade: q.label, baixo: NOMES[baixoPc], menor: q.menor, pcs: q.ivs.map((i) => (raizPc + i) % 12) };
}

/** Posição fechada perto do Dó central, para o desenho no teclado (notas MIDI). */
export function voicing(c) {
  const base = 60 + (c.raizPc > 6 ? c.raizPc - 12 : c.raizPc);
  return c.pcs.map((pc, i) => {
    let n = base + ((pc - c.raizPc + 12) % 12);
    if (i > 0 && n <= base) n += 12;
    return n;
  });
}

const ROMANOS = ["I", "bII", "II", "bIII", "III", "IV", "#IV", "V", "bVI", "VI", "bVII", "VII"];

/** Grau do acorde no tom, ex.: Am em Dó maior -> "vi". */
export function grau(c, tonica, modo) {
  let r = ROMANOS[(c.raizPc - (PC[tonica] ?? 0) + 12) % 12];
  if (modo === "minor") r = r.replace("bIII", "III").replace("bVI", "VI").replace("bVII", "VII");
  return c.menor ? r.toLowerCase() : r;
}

export function nomeTom(key) {
  if (!key) return "";
  return `${key.tonic} ${key.mode === "minor" ? "menor" : "maior"}`;
}

/** Índice do acorde que soa no tempo t (busca binária), -1 se nenhum. */
export function acordeEm(acordes, t) {
  let lo = 0, hi = acordes.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (t < acordes[m].start_time) hi = m - 1;
    else if (t >= acordes[m].end_time) lo = m + 1;
    else return m;
  }
  return -1;
}
