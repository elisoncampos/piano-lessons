# Tônica — piano no seu teclado MIDI

Aulas de piano para quem nunca tocou e quer chegar nas músicas de videogame (Zelda, Chrono, Final Fantasy, Dragon Quest, Ys).
Uma coisa por vez: o teclado na tela acende a próxima tecla, mostra o dedo e espera você acertar.

React + Vite + shadcn/ui (Base UI) + Tailwind. Tudo roda no navegador, sem backend e sem conta.

## Rodando

```bash
npm install
npm run dev
```

Abra no **Chrome ou Edge** (o Safari não tem Web MIDI). Na primeira vez o navegador pede permissão para acessar dispositivos MIDI.

Sem teclado MIDI? Clique nas teclas ou use o teclado do computador: `A W S E D F T G Y H U J K` (Z/X mudam a oitava).

## O que tem

- **Aulas** — 24 lições em partes curtas: primeiros passos, ritmo, mão esquerda, acordes, o som dos jogos e músicas dos jogos. Cada lição tem um passo por tela, com posição da mão e dedilhado.
- **Músicas** — peças para tocar nota por nota, com uma mão ou as duas, e 57 músicas de Zelda: Ocarina of Time. Você também pode importar um arquivo MIDI, e ele vira uma aula.
- **Teclado livre** — reconhece o acorde que você toca (com inversão e baixo) e mostra o grau de cada nota.
- **Escalas**, **Acordes** e **Treino** — consulta e quizzes para depois do básico.

Configurações (engrenagem): tamanho do teclado (61 teclas por padrão), nomes C D E ou Dó Ré Mi, cifra brasileira ou internacional, som e volume.

### Sobre as músicas dos jogos

As músicas de **Zelda: Ocarina of Time** (de Koji Kondo, da Nintendo) vêm na pasta `midi/`, em arranjos para piano feitos por fãs.
O nome de cada arquivo diz quem arranjou e de onde veio: NinSheetMusic, BitMidi ou o site do Olimar12345.
A aula de **Saria's Song** usa o arquivo dessa pasta, ou outro MIDI que você trouxer: o app acha o começo dela, passa para Fá e pula a introdução.

Para pôr mais músicas, coloque os arquivos numa pasta dentro de `midi/`, uma pasta por jogo:

```
midi/Zelda - Ocarina of Time/Song of Storms - G-Han [NinSheetMusic].mid
```

Cada pasta vira uma seção da lista de músicas (`Zelda - Ocarina of Time` aparece como “Zelda: Ocarina of Time”), da mais fácil para a mais difícil.
O nome do arquivo diz a música, quem fez o arranjo e de onde veio; só a música é obrigatória.
O app adivinha as mãos e deixa uma nota por vez em cada mão, como na importação.
Arquivo MIDI não traz dedilhado, então o app calcula um para cada mão, nessas músicas e nas que você importar: mantém a mão numa posição de cinco dedos enquanto a melodia deixa, passa o polegar nas escalas, tira o polegar das teclas pretas e muda a mão de lugar nas pausas (`src/lib/music/auto-fingering.ts`).
Os arquivos só são baixados quando a lista de músicas (ou a aula que usa um deles) abre.
O resto do conteúdo foi escrito para o app ou é de domínio público.

## Estrutura

- `src/content/lessons.ts` — as lições; `src/content/pieces.ts` — as peças e músicas; `src/content/library.ts` — as músicas da pasta `midi/`.
- `src/lib/music` — teoria musical, melodias e detecção de acordes. Testes: `npm test`.
- `src/lib/midi` — Web MIDI e leitura de arquivos `.mid`; `src/lib/audio` — sintetizador simples (Web Audio).
- `src/store` — estado (notas pressionadas, configurações, progresso, músicas importadas).
- `src/components/piano` — teclado; `src/components/practice` — exercícios reutilizáveis.
