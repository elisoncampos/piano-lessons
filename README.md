# Diatônica — piano no seu teclado MIDI

Aulas de piano para quem quer aprender desde as primeiras notas e montar seu repertório.
Uma coisa por vez: o teclado na tela acende a próxima tecla, mostra o dedo e espera você acertar.

React + Vite + shadcn/ui (Base UI) + Tailwind. O piano funciona no navegador. A API Node com SQLite salva o progresso de quem cria uma conta.

## Rodando

Use Node.js 24.12 ou superior. O Vite inicia a API no mesmo endereço do aplicativo.

```bash
npm install
npm run dev
```

Abra no **Chrome ou Edge** (o Safari não tem Web MIDI). A página inicial (`/`) mostra uma prévia animada. É preciso entrar para acessar a área de estudo. O navegador pede acesso aos dispositivos MIDI ao abrir a área de estudo.

Sem teclado MIDI? Clique nas teclas ou use o teclado do computador: `A W S E D F T G Y H U J K` (Z/X mudam a oitava).

## Contas e progresso

Abra **Criar conta** (`/conta?cadastro`), escolha uma meta diária e guarde o código de recuperação. O e-mail identifica a conta. Não há envio ou confirmação de e-mail. Para recuperar o acesso, use **Esqueci a senha** e o código. A troca de senha encerra as outras sessões e gera um código novo. Sem a senha e sem o código, a conta não pode ser recuperada pelo aplicativo.

Quem já estudou no antigo modo visitante mantém os dados locais. Ao cadastrar, você pode copiar o progresso para a conta. A cópia de visitante continua no navegador, acessível a quem usa o mesmo perfil do navegador. Entrar em uma conta existente preserva os dois históricos separados. O histórico anterior de XP é reconstruído das aulas e das tentativas que ainda estavam salvas.

**Progresso** (`/progresso`) permite continuar do último passo, acompanhar dias de prática, comparar semanas e ver as 40 atividades mais recentes. Cada aula concluída pela primeira vez vale 20 XP. Uma prática de música vale 10, uma escala vale 6 e um acorde ou acerto de quiz sem dica vale 3. Uma execução avaliada com 100% sem ajuda ganha mais 5. A cada 150 XP o nível sobe. A sequência usa a data local de cada prática. Tocar livre e ouvir demonstrações não geram pontos. Os resultados são pessoais e informados pelo navegador, sem validação competitiva da execução.

O servidor recebe o progresso das aulas e escalas, dados do professor, histórico, títulos, preferências de prática e recordes. Os arquivos MIDI pessoais ficam por conta no dispositivo. Para tocar um arquivo pessoal em outro navegador, importe-o ali também. A câmera, os dispositivos MIDI, o som e as preferências de interface continuam locais.

Em **Minha conta**, altere nome, meta e senha, exporte o progresso em JSON ou exclua a conta. O app guarda uma cópia local das alterações pendentes e tenta reenviá-las ao reconectar ou voltar à aba. Se duas versões divergirem, exporte a cópia local e escolha a versão a manter. Não há mesclagem automática. A exclusão remove o cadastro, sessões, progresso no servidor e os dados locais da conta neste navegador. Cópias de visitante e dados locais de outros dispositivos permanecem nesses dispositivos.

## Execução do serviço

```bash
npm ci
npm test
npm run lint
npm run build
npm start
```

`npm start` serve `dist/` e `/api/` em `http://127.0.0.1:3000`. Por padrão, desenvolvimento, preview e produção local usam `.data/tonica.sqlite`. Configure `TONICA_DB` com caminhos distintos para isolar ambientes. A suíte de testes usa bancos descartáveis.

### Vercel e Turso

A produção usa `api/[action].ts` na mesma origem do site. A função acessa o banco Turso exclusivo da Diatônica. Aplique `server/tables.sql` ao inicializar um banco vazio. A migração pode ser repetida e preserva tabelas existentes.

Configure apenas no ambiente Production da Vercel e publique uma nova versão.

- `TONICA_ORIGIN` é a origem HTTPS pública, sem barra final. A API também aceita o gêmeo www/apex (por exemplo `https://diatonica.com.br` e `https://www.diatonica.com.br`).
- `TURSO_DATABASE_URL` é a URL libSQL do banco.
- `TURSO_AUTH_TOKEN` é um segredo do servidor. Restrinja a credencial ao banco da aplicação. A API lê, insere, atualiza e exclui registros em `users` e `attempts`. A autenticação é um JWT HS256 stateless (cookie HttpOnly e/ou `Authorization: Bearer`); a tabela legada `sessions` pode existir no banco, mas a aplicação não a usa.
- `JWT_SECRET` (ou `AUTH_SECRET`) assina os JWTs. Recomendado na Vercel. Se estiver ausente em produção, a API deriva um fallback determinístico de `TURSO_AUTH_TOKEN` para não derrubar o deploy.

Mantenha as três variáveis sem prefixo `VITE_`. As prévias da Vercel e os builds estáticos (`VITE_TONICA_STATIC=1`) mostram a página inicial e encaminham o acesso à versão publicada. As aulas requerem uma sessão ativa.

### Servidor Node com armazenamento local

Também é possível servir o build padrão e a API com uma instância Node, disco persistente fora das pastas públicas e um proxy HTTPS na frente. Para executar com proxy local, configure as variáveis no processo Node.

```bash
TONICA_ORIGIN=https://piano.example.com TONICA_DB=/srv/tonica/data/study.sqlite HOST=127.0.0.1 PORT=3000 npm start
```

- Use a origem HTTPS real, sem barra no fim. Sem `TONICA_ORIGIN`, a API aceita apenas endereços locais. Preserve `Origin` no proxy. A API limita requisições a 4 MiB. O limite de autenticação usa o endereço da conexão e pode ser compartilhado pelos usuários do mesmo proxy.
- As senhas usam [scrypt com sal individual](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt). O banco guarda hashes dos códigos de recuperação. A autenticação emite um JWT HS256 (30 dias) no [cookie](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#cookies) HttpOnly SameSite=Lax (Secure em HTTPS) e também no JSON (`token`) para clientes `Authorization: Bearer`. Troca de senha ou recuperação invalida JWTs anteriores sem tabela de sessão.
- Restrinja o acesso ao volume e configure backups consistentes do SQLite, incluindo um teste de restauração. Antes de abrir ao público, revise o uso do repertório de terceiros, a política de dados e os limites do proxy. A aplicação não processa pagamentos.

## O que tem

- **Aprender** — 28 aulas. As cinco primeiras levam da postura até a primeira música, com demonstração, prática e desafio de memória.
- **Partitura** — quatro aulas guiadas de leitura, incluídas nas 28. Comece pela clave de Sol, aprenda a contar durações e pausas e avance para a clave de Fá e as duas mãos.
- **Músicas** — peças para tocar nota por nota, com uma mão ou as duas. Você também pode importar um arquivo MIDI, e ele vira uma aula.
- **Tocar livre** — reconhece o acorde que você toca (com inversão e baixo) e mostra o grau de cada nota.
- **Técnica** reúne Acordes, Escalas e Desafios.

Configurações (engrenagem): tamanho do teclado (61 teclas por padrão), nomes C D E ou Dó Ré Mi, cifra brasileira ou internacional, som e volume.

### Meu Professor

O professor recebe você em **Aprender**. Escolha **Começar do zero** ou **Já toco um pouco**. O teste de nível recomenda um ponto de partida em até três desafios. As aulas anteriores ficam disponíveis e o teste não concede XP. A tela inicial também mostra onde você parou, o que revisar e como retomar a última prática.

O fluxo adapta a metodologia do [LearnHarness](https://learnharness.ai/) com regras locais. Você tenta responder a uma pergunta, recebe uma explicação e toca o exercício. O professor oferece pistas graduais e propõe um novo trecho sem teclas iluminadas. Após o primeiro acerto independente, as revisões vêm em intervalos de 1, 3, 7 e 14 dias. O uso de uma pista no desafio gera uma sugestão de revisão imediata. O navegador não envia as tentativas ao LearnHarness.

Em **Músicas** ou **Técnica**, escolha a peça, escala ou acorde e use **Praticar por etapas**. Selecione a mão e use **Avaliar meu nível** para experimentar a primeira frase. Em **Começar sessão**, seis etapas alternam aquecimento, revisão, técnica, repertório, memória e reteste. Os 20 minutos são uma sugestão. Você pode repetir os trechos à vontade.

A ajuda vai da mão 3D com teclas iluminadas até tocar de memória, passando pela mão sem iluminação, pelos dedos numerados e pelos nomes das notas. **Pedir dica** e **Ver demonstração** marcam a tentativa como assistida. Para fazer uma tentativa independente, escolha o nível 5 e use **Recomeçar**. A próxima frase da música entra depois de uma sessão com o desafio de memória bem-sucedido.

O professor compara os intervalos entre notas com o seu andamento e o ritmo escrito. Use **Isolar trecho** para retomar uma passagem e assistir à demonstração em velocidade reduzida. O mapa estima o domínio de cada habilidade e sugere a próxima revisão. O cálculo é local e guarda até 30 tentativas por objetivo e mão. As tentativas ficam em `tonica-professor` no modo visitante e sincronizam com o servidor quando você entra na conta. Execuções completas de músicas, escalas de uma oitava e acordes na tela de consulta também entram como prática guiada.

#### Ler enquanto toca

Abra **Partitura** (`/partitura`) para ver e ouvir um exemplo. Em **Músicas**, as notas sempre caem em cascata até o teclado. Durante a execução, clique em **Partitura** ou pressione **M** para mostrar ou esconder a pauta acima da cascata. Ela passa da direita para a esquerda pela linha dourada. O andamento e o ponto da música ficam intactos. Cada música começa com a pauta recolhida. Azul indica a mão direita, laranja a esquerda e cinza o acompanhamento automático. **No seu tempo** espera a nota correta. **Ouvir** e **No ritmo** seguem o andamento escolhido.

O piano roll segue os tempos do arquivo. A pauta usa a fonte Bravura (licença em `public/licenses/bravura.txt`) e estima figuras e acidentes a partir das notas. Em MIDIs complexos, vozes simultâneas, quiálteras e grafia tonal podem diferir de uma edição impressa. O professor avalia o intervalo entre os ataques, sem medir o tempo que cada tecla fica pressionada.

#### Câmera do professor

Dentro de uma etapa, abra **Câmera** e clique em **Ligar câmera**. Use o navegador em localhost ou HTTPS. Uma webcam acima do piano funciona melhor, com as teclas, os dedos e os pulsos no quadro. Se o celular já estiver configurado como webcam no computador, ele aparece no seletor de câmeras.

1. Selecione a primeira e a última tecla branca visíveis ou escolha **Definir pelo MIDI** e toque as duas, da mais grave para a mais aguda.
2. Marque os quatro cantos externos da faixa, começando pelo fundo no lado grave e seguindo as instruções. Confira o alinhamento das teclas pretas e clique em **Usar calibração**. Refaça o ajuste se mover a câmera.
3. Toque no piano MIDI. A câmera estima o dedo de cada nota reconhecida pelo professor, com sugestões sobre a curvatura dos dedos e a inclinação lateral da mão após movimentos repetidos. No desafio de memória, os comentários ficam para o fim. Use **Treinar dedilhado** para rever uma passagem.

O vídeo é processado localmente, sem microfone nem gravação. Os resultados da câmera ficam na tentativa atual e não mudam a pontuação. A câmera desliga ao sair do exercício para o painel, ocultar a aba ou clicar no botão de desligar. O rastreamento continua entre etapas da mesma sessão. A imagem de uma única câmera não mede com precisão a altura do pulso ou a tensão muscular. Dedos encobertos, atraso da câmera e enquadramento podem afetar a leitura.

O detector usa o [MediaPipe Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web). O [modelo float16, versão 1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) está em `public/models/hand-landmarker`. O Vite inclui o WebAssembly do pacote `@mediapipe/tasks-vision` na compilação. O navegador só carrega o detector quando a câmera é ativada.

### Tutor 3D

O tutor começa ligado nas músicas, nos acordes, nas escalas e nas aulas com dedilhado. A mão azul mostra a direita e a laranja mostra a esquerda. Os números vão de 1 (polegar) a 5 (mindinho). O marcador fica verde quando a tecla indicada é pressionada ou na demonstração. O MIDI informa quais teclas foram tocadas, sem identificar os dedos usados.

Em **Acordes**, escolha a mão para treinar. Quando o acorde exige as duas mãos, o tutor divide as notas entre elas. Em **Escalas**, o tutor usa o dedilhado padrão quando disponível e calcula uma sugestão para as demais escalas.

Use **Tutor 3D** acima do teclado, o ícone de mão nas músicas ou as configurações para ligar ou desligar. A preferência fica salva no navegador. Sem WebGL 2, os números continuam nas teclas.

O Three.js anima uma cópia local do modelo [generic-hand do WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles/tree/main/packages/assets/profiles/generic-hand), com malha suavizada e a mão direita espelhada para a esquerda. Veja a [licença MIT do modelo](public/models/hand/LICENSE.md).

### Visibilidade do repertório

Organize os arquivos em `midi/Coleção/Música - Arranjador [Fonte].mid`. Só o título é obrigatório.
Em `midi/catalog.ts`, use `published: false` para ocultar uma coleção ou um arquivo específico pelo caminho relativo à pasta `midi/`. A regra da coleção prevalece. Para peças internas, a mesma flag em `repertoire` de `src/content/pieces.ts` controla a presença no menu de músicas. Reinicie o servidor de desenvolvimento ou publique outra versão para aplicar a alteração. O build ignora arquivos ocultos antes de gerar os recursos do site. As regras de publicação não removem os arquivos do repositório nem apagam o progresso dos alunos.

Defina `ADMIN_USER_ID` no servidor com o ID da conta autorizada e publique novamente. Após o login, essa conta também vê o repertório oculto. A API `GET /api/library` verifica a sessão e o ID a cada consulta. Sem essa variável, ninguém recebe os arquivos ocultos pela API.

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
