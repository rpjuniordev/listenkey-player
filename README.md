# Listenkey Player

**O Listenkey no celular.** O Listenkey Player abre os arquivos **`.lkey`** criados pelo
[Listenkey](https://github.com/rpjuniordev/listenkey) no computador e toca a música com tudo
sincronizado:

- **Piano roll** com as notas caindo até o teclado (88 teclas com o celular deitado; em pé, 3 ou 4
  oitavas ajustadas à música, com **< >** para mudar a oitava)
- **Acorde atual e o próximo**, com o desenho no teclado e o grau no tom, e a faixa de acordes
  (toque num acorde para ir até ele)
- **Guitarra e baixo** no braço do instrumento (ou no teclado), **bateria** em grade com as peças do kit
- **Velocidade** 0,5x / 0,75x / 1x / 1,25x sem mudar o tom, **repetir trecho** de 5, 10 ou 15 s
- **Mixer**: desligue ou abaixe um instrumento para tocar junto (quando o `.lkey` tem as faixas separadas)
- Vídeo junto, quando a música veio de um vídeo

> **Aviso de autoria:** Listenkey © 2026 Ronaldo Jr (rpjuniordev). A versão oficial e gratuita
> está só em **[github.com/rpjuniordev/listenkey](https://github.com/rpjuniordev/listenkey)**. Se te cobraram pelo Listenkey, você pagou por algo gratuito.

## Instalar

1. No celular, abra **https://rpjuniordev.github.io/listenkey-player/** no Chrome.
2. Menu **⋮ → Instalar app** (ou **Adicionar à tela inicial**).
3. Pronto: o Listenkey Player ganha ícone próprio, abre em tela cheia e funciona **sem internet**.

Também funciona no computador (Chrome ou Edge: ícone de instalar na barra de endereço) e no iPhone
(Safari → Compartilhar → Adicionar à Tela de Início).

## Usar

1. No Listenkey do computador, analise a música e salve o arquivo **`.lkey`**.
2. Mande o arquivo para o celular (WhatsApp, e-mail, Google Drive ou cabo USB).
3. No Player, toque em **Abrir .lkey**, ou no WhatsApp use **Compartilhar → Listenkey Player**.
   No computador, dá para abrir o `.lkey` com duplo clique (app instalado) ou arrastar para a janela.

No tocador:

- **Toque rápido na tela** mostra ou esconde a barra de controles (ela some sozinha enquanto a música toca).
- **Pinça (dois dedos)** aproxima ou afasta as notas (quantos segundos aparecem na tela).
- Os botões no topo trocam o instrumento; cada instrumento tem a sua cor.
- No computador: **Espaço** toca/pausa, **← →** volta/avança 5 s, **Home** volta ao início, roda do mouse aproxima/afasta.

A tela não apaga enquanto a música toca.

## Privacidade

**Nada sai do aparelho.** O Player não tem conta, login, servidor nem anúncios, e não envia nada
para a internet. As músicas abertas ficam guardadas só no navegador do próprio aparelho (IndexedDB).
Para apagar, use a lixeira na lista (o arquivo `.lkey` original não é apagado).

## Como é feito

HTML, CSS e JavaScript puro, sem etapa de build e sem nada carregado de fora: o que está no
repositório é exatamente o que o navegador abre. Publicado pelo GitHub Pages.

| Arquivo | Para que serve |
|---|---|
| `index.html` | telas: biblioteca, tocador e janelas |
| `style.css` | tema escuro, barra flutuante, celular em pé e deitado |
| `app.js` | lógica do app |
| `telas.js` | desenhos: piano roll, braço, bateria, acorde, barra de progresso |
| `teoria.js` | acordes, graus e tons |
| `banco.js` | biblioteca guardada no aparelho (IndexedDB) |
| `zip.js` | leitor do `.lkey` (um zip) sem biblioteca |
| `sw.js` | funciona sem internet e recebe o "Compartilhar" do Android |
| `manifest.webmanifest` | nome, ícones, cores, "abrir com" e "compartilhar" |

O formato `.lkey` está descrito em `engine/listenkey_engine/lkey.py`, no repositório do Listenkey.

**Nova versão:** mude o número em `VERSAO` (`app.js`) e em `CACHE` (`sw.js`); sem isso o celular
continua com a versão velha guardada.

Componentes de terceiros: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)
(Kazuhiko Arase, MIT), fontes Poppins (SIL OFL 1.1) e Roboto Mono (Apache 2.0).

## Licença

GNU GPL v3.0, a mesma do Listenkey. Veja [LICENSE](LICENSE).
