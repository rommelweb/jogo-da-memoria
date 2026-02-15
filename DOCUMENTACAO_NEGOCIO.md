# 🎮 Jogo da Memória - Unicórnios & Princesas

## Documentação de Negócio

**Versão:** 1.0.0  
**Data:** 15/02/2026  
**Autor:** Rommel Peixoto

---

## 📋 Visão Geral

O **Jogo da Memória - Unicórnios & Princesas** é um jogo multiplayer online inspirado no clássico jogo da memória, com temática infantil voltada para crianças. O jogo permite que 2 a 4 jogadores participem de partidas em tempo real, encontrando pares de cartas com ilustrações de unicórnios, princesas, fadas e outros elementos mágicos.

---

## 🎯 Objetivo do Jogo

O objetivo é encontrar o maior número de pares de cartas idênticas. O jogador que acertar um par ganha 1 ponto e continua jogando. Se errar, a vez passa para o próximo jogador.

---

## 👥 Público-Alvo

- **Idade:** Crianças de 4 a 12 anos
- **Perfil:** Famílias, escolas, festas infantis
- **Número de jogadores:** 2 a 4 jogadores por sala

---

## 🎲 Dinâmica do Jogo

### 1. Entrada no Jogo
1. O jogador acessa a aplicação web
2. Digita seu nome (até 20 caracteres)
3. Escolhe a quantidade de cartas: **5, 8, 12 ou 18 pares**
4. (Opcional) Digita um código de sala alfanumérico de **3 a 10 caracteres**
5. Clica em **Entrar na Sala**
6. Regras do botão **Entrar na Sala**:
   - Se o código informado existir, entra na sala
   - Se o código informado não existir, cria a sala com esse código e vira anfitrião
   - Se nenhum código for informado, cria sala com código automático

### 2. Sala de Espera (Lobby)
- O primeiro jogador a criar a sala é o **anfitrião** (recebe uma coroa 👑)
- O anfitrião pode expulsar outros jogadores
- Mínimo de 2 jogadores para iniciar
- Máximo de 4 jogadores por sala
- Código da sala: alfanumérico de 3 a 10 caracteres quando manual, ou 6 caracteres quando gerado automaticamente (ex: ABC123)

### 3. Durante o Jogo
- **Vez do jogador:** Indicado com destaque dourado e animação
- **Virar carta:** Clique para revelar a imagem
- **Encontrar par:** Cartas ficam verdes com efeito brilhante ✨
- **Errar par:** Cartas viram de volta após 1 segundo
- **Continuidade:** Quem acerta continua jogando

### 4. Fim da Rodada
- Quando todos os pares são encontrados
- Aparece modal com ranking dos jogadores
- Mostra placar da rodada e total da sessão
- Anfitrião pode iniciar nova rodada ou encerrar sessão

---

## 🏆 Sistema de Pontuação

| Ação | Pontuação |
|------|-----------|
| Encontrar um par | +1 ponto |
| Errar um par | 0 pontos |

**Placares:**
- **Rodada:** Pontos apenas da partida atual
- **Sessão:** Soma de todas as rodadas jogadas

---

## 🎨 Temas das Cartas

O jogo possui 18 temas infantis em estilo cartoon:

| Emoji | Tema | Emoji | Tema |
|-------|------|-------|------|
| 🦄 | Unicórnio | 👑 | Princesa |
| 🧚 | Fada | 🌈 | Arco-íris |
| ⭐ | Estrela | 🎀 | Laço |
| 🦋 | Borboleta | 🌸 | Flor |
| 🍦 | Sorvete | 🎈 | Balão |
| 🐱 | Gatinho | 🌙 | Lua |
| 💎 | Joia | 🎠 | Carrossel |
| 🏰 | Castelo | 🍭 | Pirulito |
| 🎪 | Circo | 🌺 | Hibisco |

---

## 🖥️ Telas do Jogo

### Tela Inicial (Home)
- Campo para nome do jogador
- Seleção de dificuldade (5, 8, 12 ou 18 pares)
- Seletor de tema das cartas
- Campo para código da sala (opcional)
- Botão "Entrar na Sala"

### Sala de Espera (Lobby)
- Código da sala destacado (para compartilhar)
- Lista de jogadores com avatares
- Indicador do anfitrião
- Botão "Iniciar Jogo" (anfitrião)
- Botão "Expulsar" (anfitrião, ao lado de cada jogador)
- Botão "Sair da Sala"

### Tela do Jogo
- Painel superior com jogadores e placares
- Indicador de vez (destaque no jogador atual)
- Tabuleiro com cartas em grid
- Animação de flip 3D nas cartas
- Contador de pares encontrados
- Botão de som (ligar/desligar)
- Botão "Sair"

### Modal de Fim de Rodada
- Animação de confetti 🎉
- Troféu para o vencedor
- Ranking com posições
- Pontuação de cada jogador
- Botão "Nova Rodada" (anfitrião)
- Botão "Encerrar Sessão" (anfitrião)

---

## 🎨 Design e Interface

### Paleta de Cores
- **Primária:** Rosa choque (#FF69B4)
- **Secundária:** Dourado (#FFD700)
- **Fundo:** Rosa claro (#FFF0F5)
- **Sucesso:** Verde (#98FB98)
- **Erro:** Salmão (#FFA07A)

### Tipografia
- **Títulos:** Nunito (fonte infantil arredondada)
- **Texto:** Poppins (moderna e legível)

### Animações
- Bolhas flutuantes no background
- Flip 3D nas cartas
- Shake ao errar
- Brilho ao acertar
- Confetti ao ganhar
- Bounce na vez do jogador

---

## 🔧 Funcionalidades do Anfitrião

- ✅ Iniciar jogo (com 2+ jogadores)
- ✅ Expulsar jogadores da sala
- ✅ Iniciar nova rodada
- ✅ Encerrar sessão
- ✅ Transferência automática de host (se sair)

---

## 🔄 Fluxo de Reconexão

- Jogador expulso pode reentrar com o mesmo código
- Se anfitrião sair, o próximo jogador assume
- Sala é excluída quando todos saem
- Dados não persistem (tudo em memória)

---

## 📱 Requisitos Técnicos Mínimos

- Navegador moderno (Chrome, Firefox, Safari, Edge)
- Conexão com internet
- JavaScript habilitado
- WebSocket suportado

---

## 🎪 Modos de Jogo

| Modo | Pares | Grid | Dificuldade |
|------|-------|------|-------------|
| Fácil | 5 | 2x5 | ⭐ |
| Médio | 8 | 4x4 | ⭐⭐ |
| Difícil | 12 | 4x6 | ⭐⭐⭐ |
| Desafio | 18 | 6x6 | ⭐⭐⭐⭐⭐ |

---

## 🎊 Eventos Especiais

- **Vitória:** Confetti colorido caindo
- **Empate:** Modal indica "Rodada Empatada!"
- **Novo Recorde:** Destaque especial no ranking
- **Jogador Expulso:** Mensagem "Você foi expulso da sala"

---

## 📞 Suporte

Para dúvidas ou sugestões, entre em contato com o desenvolvedor.

---

**© 2026 Rommel Peixoto - Todos os direitos reservados**
