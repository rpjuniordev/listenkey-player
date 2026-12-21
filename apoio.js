// Aviso de autoria + "Apoie o Listenkey" (Pix), no padrão dos apps do Rpjunior
// (PADRAO-AUTORIA-APOIO.md). Os mesmos dados do Listenkey Editor.
import qrcode from "./lib/qrcode.mjs";

export const APOIO = {
  app: "Listenkey",
  ano: "2026",
  repo: "github.com/rpjuniordev/listenkey",
  licenca: "Software livre sob a licença GNU GPL v3.0: pode ser usado, estudado e modificado. " +
    "Quem distribuir o Listenkey Player, mesmo modificado, tem que manter os créditos e entregar o " +
    "código-fonte sob a mesma licença.",
  chave: "0c4bccea-d8e2-4860-ad8f-464a010a6acf", // vazio = botão de apoio escondido
  nome: "RONALDO JR",
  cidade: "BRASIL",
};

export const AVISO = `${APOIO.app} © ${APOIO.ano} Ronaldo Jr (rpjuniordev). Versão oficial e ` +
  `gratuita só em ${APOIO.repo}. Se te cobraram por ele, você pagou por algo gratuito.`;

/** BR Code Pix estático (sem valor: quem paga digita o valor). */
export function pixCopiaECola({ chave, nome, cidade }) {
  const limpar = (s, n) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().slice(0, n);
  const campo = (id, v) => id + String(v.length).padStart(2, "0") + v;
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", chave.trim());
  const s = campo("00", "01") + campo("26", conta) + campo("52", "0000") + campo("53", "986") +
    campo("58", "BR") + campo("59", limpar(nome, 25)) + campo("60", limpar(cidade, 15)) +
    campo("62", campo("05", "***")) + "6304";
  let crc = 0xffff; // CRC16-CCITT (poli 0x1021, início 0xFFFF)
  for (const ch of new TextEncoder().encode(s)) {
    crc ^= ch << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return s + crc.toString(16).toUpperCase().padStart(4, "0");
}

async function copiar(btn, texto, ok) {
  const antes = btn.textContent;
  try { await navigator.clipboard.writeText(texto); btn.textContent = ok; }
  catch { btn.textContent = "Não deu para copiar"; }
  setTimeout(() => (btn.textContent = antes), 2000);
}

export function iniciarApoio(versao) {
  const $ = (id) => document.getElementById(id);
  const sobre = $("dlg-sobre"), apoie = $("dlg-apoie");
  const temChave = APOIO.chave.trim() !== "";

  $("sobre-versao").textContent = `versão ${versao}`;
  $("sobre-aviso").textContent = AVISO;
  $("sobre-licenca").textContent = APOIO.licenca;
  $("btn-sobre").onclick = () => sobre.showModal();
  $("sobre-fechar").onclick = () => sobre.close();

  document.querySelectorAll(".btn-apoie").forEach((b) => {
    b.hidden = !temChave;
    b.onclick = () => { sobre.close(); apoie.showModal(); };
  });
  if (temChave) {
    const codigo = pixCopiaECola(APOIO);
    const qr = qrcode(0, "M"); qr.addData(codigo); qr.make();
    $("apoie-qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    $("apoie-chave").textContent = APOIO.chave;
    $("copiar-chave").onclick = () => copiar($("copiar-chave"), APOIO.chave, "Chave copiada");
    $("copiar-codigo").onclick = () => copiar($("copiar-codigo"), codigo, "Código copiado");
  }
  $("apoie-fechar").onclick = () => apoie.close();
}
