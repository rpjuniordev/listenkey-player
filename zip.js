// Leitor de zip sem biblioteca: lê o diretório central e extrai cada arquivo
// (guardado sem compressão ou com deflate, usando o DecompressionStream do navegador).

export async function lerZip(arquivo) {
  const buf = new Uint8Array(await arquivo.arrayBuffer());
  const dv = new DataView(buf.buffer);
  // fim do diretório central: assinatura 0x06054b50 nos últimos ~64 KB
  let fim = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  }
  if (fim < 0) throw new Error("não é zip");
  const total = dv.getUint16(fim + 10, true);
  let p = dv.getUint32(fim + 16, true);
  const entradas = new Map();
  const dec = new TextDecoder();
  for (let n = 0; n < total; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("zip corrompido");
    const metodo = dv.getUint16(p + 10, true);
    const tamComp = dv.getUint32(p + 20, true);
    const lenNome = dv.getUint16(p + 28, true), lenExtra = dv.getUint16(p + 30, true), lenCom = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const nome = dec.decode(buf.subarray(p + 46, p + 46 + lenNome));
    entradas.set(nome, { metodo, tamComp, local });
    p += 46 + lenNome + lenExtra + lenCom;
  }

  async function bytes(nome) {
    const e = entradas.get(nome);
    if (!e) return null;
    const ini = e.local + 30 + dv.getUint16(e.local + 26, true) + dv.getUint16(e.local + 28, true);
    const dados = buf.subarray(ini, ini + e.tamComp);
    if (e.metodo === 0) return dados;
    if (e.metodo !== 8) throw new Error("compressão não suportada");
    const s = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }

  return {
    nomes: [...entradas.keys()],
    tem: (nome) => entradas.has(nome),
    bytes,
    async json(nome) { const b = await bytes(nome); return b ? JSON.parse(dec.decode(b)) : null; },
    async blob(nome, tipo) { const b = await bytes(nome); return b ? new Blob([b], { type: tipo }) : null; },
  };
}
