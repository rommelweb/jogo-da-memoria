# Memoria Infantil Multiplayer

Jogo da memoria infantil multiplayer (2 a 4 jogadores) com WebSocket, regras classicas e UX premium.

## Stack

- Frontend: React + Vite + TypeScript
- Backend: Fastify + Socket.IO + TypeScript
- Shared: pacote `@memoria/shared` com tipos e schemas Zod
- Audio: Howler.js
- Deploy: Render (1 Web Service)

## Requisitos

- Node.js 20+
- npm 10+

## Executar localmente

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend/socket: `http://localhost:3000`

## Fluxo de entrada na sala

- A Home possui apenas o botao `Entrar na Sala`.
- O campo de codigo da sala e opcional.
- Se o usuario informar um codigo alfanumerico (3 a 10 chars):
  - se a sala existir, ele entra nela;
  - se a sala nao existir, a sala e criada automaticamente com esse codigo e o usuario vira anfitriao.
- Se o usuario nao informar codigo, uma sala nova e criada com codigo automatico.
- A criacao de sala pelo fluxo de entrada usa os valores selecionados de pares e tema da Home.

## Modais de resultado premium

- Os modais de `Fim da Rodada` e `Sessao Encerrada` usam direcao visual Royal Candy.
- Estrutura dos modais:
  - cabecalho com badge de contexto;
  - card de destaque do vencedor;
  - podio (top 3);
  - ranking completo com leitura rapida.
- No modal de rodada:
  - a sessao mostra delta por jogador `(+N nesta rodada)`.
  - nao exibe metricas individuais (`Pares da rodada`, `Sua posicao`, `Seus pontos`) nem `Ranking da rodada`.
- No modal de sessao:
  - o botao `Fechar` pode ser acionado por mouse, teclado e `Esc`.

## Responsividade do tabuleiro (mobile/tablet)

- No mobile e tablet (ate `1024px`), as colunas do tabuleiro ficam fixas por quantidade de pares:
  - `5 pares`: 2 cartas por linha
  - `8 pares`: 4 cartas por linha
  - `12 pares`: 4 cartas por linha
  - `18 pares`: 4 cartas por linha

## Build e start de producao

```bash
npm run build
npm run start
```

Servidor sobe em `PORT` (ou `3000` por padrao) e serve o frontend buildado.

## Testes

```bash
npm test
```

## Pipeline de Cartas SVG

Os assets das faces das cartas agora sao gerados por pipeline, sem alterar regras do jogo.

### Estrutura

- Templates por tema: `client/assets-src/templates/{deck}-face.svg`
- Icones temporarios: `client/assets-src/icons-temp/{deck}/{cardKey}.svg`
- Icones licenciados finais: `client/assets-src/icons-licensed/{deck}/{cardKey}.svg`
- Saida final usada pelo jogo: `client/public/cards/{deck}/{cardKey}.svg`

### Comandos

```bash
# 1) gera icones temporarios em SVG
npm run cards:seed:temp

# 2) compoe as 54 faces usando os icones temporarios
npm run cards:build:temp

# 3) valida ausencia de placeholders antigos e tags <text>
npm run cards:validate
```

`cards:validate` agora tambem falha se detectar artes SVG duplicadas (mesmo hash) dentro do mesmo baralho,
tanto no output final (`client/public/cards`) quanto nas fontes de icones (`icons-temp` e, quando houver SVGs, `icons-licensed`).

Para quando o pack final estiver pronto:

```bash
npm run cards:build:licensed
npm run cards:validate
```

## Observacao de Licenca (fase temporaria)

O seed temporario usa icones Twemoji para acelerar a substituicao dos placeholders.
Antes da publicacao final, troque para os SVGs licenciados em `icons-licensed`.

## Deploy no Render (1 servico)

O arquivo `render.yaml` ja define:

- Build command: `npm install && npm run build`
- Start command: `npm run start`
- Health check: `/health`

Use apenas 1 replica para manter o estado em memoria consistente.
