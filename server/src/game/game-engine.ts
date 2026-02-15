import { customAlphabet, nanoid } from 'nanoid';
import {
  CARD_CATALOG,
  ROOM_CODE_LENGTH,
  type CardDefinition,
  type CardStateView,
  type DeckTheme,
  type RankingEntry,
  type RoomStateView,
} from '@memoria/shared/protocol';
import type { CardStateInternal, PlayerStateInternal, RoomStateInternal } from './types.js';

export type RandomFn = () => number;

export interface CreateDeckInput {
  pairCount: number;
  deckTheme: DeckTheme;
  random?: RandomFn;
  makeId?: () => string;
}

const roomCodeGenerator = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ROOM_CODE_LENGTH);

export function createRoomCode(existingCodes: Set<string>): string {
  let code = roomCodeGenerator();
  while (existingCodes.has(code)) {
    code = roomCodeGenerator();
  }
  return code;
}

export function shuffle<T>(items: T[], random: RandomFn = Math.random): T[] {
  const output = [...items];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(random() * (index + 1));
    [output[index], output[randomIndex]] = [output[randomIndex], output[index]];
  }
  return output;
}

function selectRandomUniqueCards(
  cards: CardDefinition[],
  count: number,
  random: RandomFn = Math.random
): CardDefinition[] {
  if (count > cards.length) {
    throw new Error(`Catalogo insuficiente para ${count} pares. Disponiveis: ${cards.length}.`);
  }
  return shuffle(cards, random).slice(0, count);
}

export function createDeck({ pairCount, deckTheme, random = Math.random, makeId = () => nanoid(12) }: CreateDeckInput): CardStateInternal[] {
  const selectedCardDefs = selectRandomUniqueCards(CARD_CATALOG[deckTheme], pairCount, random);
  const cards = selectedCardDefs.flatMap((definition) => {
    const createCard = (): CardStateInternal => ({
      id: makeId(),
      cardKey: definition.cardKey,
      isFaceUp: false,
      isMatched: false,
      matchedByPlayerId: null,
      matchedByLabel: null,
    });
    return [createCard(), createCard()];
  });
  return shuffle(cards, random);
}

export function toCardView(card: CardStateInternal): CardStateView {
  return {
    id: card.id,
    isFaceUp: card.isFaceUp,
    isMatched: card.isMatched,
    cardKey: card.isFaceUp || card.isMatched ? card.cardKey : undefined,
    matchedByPlayerId: card.isMatched ? card.matchedByPlayerId ?? undefined : undefined,
    matchedByLabel: card.isMatched ? card.matchedByLabel ?? undefined : undefined,
  };
}

export function toRoomStateView(room: RoomStateInternal): RoomStateView {
  return {
    roomCode: room.roomCode,
    status: room.status,
    pairCount: room.pairCount,
    selectedDeckTheme: room.selectedDeckTheme,
    roundNumber: room.roundNumber,
    turnPlayerId: room.turnPlayerId,
    hostPlayerId: room.hostPlayerId,
    players: [...room.players]
      .sort((left, right) => left.seatIndex - right.seatIndex)
      .map((player) => ({
        id: player.id,
        name: player.name,
        connected: player.connected,
        isHost: player.isHost,
        roundScore: player.roundScore,
        sessionScore: player.sessionScore,
        seatIndex: player.seatIndex,
        waitingNextRound: player.waitingNextRound,
      })),
    cards: room.cards.map(toCardView),
  };
}

export function getNextHostPlayerId(players: PlayerStateInternal[]): string | null {
  if (players.length === 0) {
    return null;
  }
  const bySeat = [...players].sort((left, right) => left.seatIndex - right.seatIndex);
  const connected = bySeat.find((player) => player.connected);
  return connected?.id ?? bySeat[0].id;
}

export function getActiveTurnPlayerId(
  players: PlayerStateInternal[],
  currentPlayerId: string | null
): string | null {
  const active = [...players]
    .filter((player) => player.connected && !player.waitingNextRound)
    .sort((left, right) => left.seatIndex - right.seatIndex);

  if (active.length === 0) {
    return null;
  }
  if (!currentPlayerId) {
    return active[0].id;
  }

  const currentIndex = active.findIndex((player) => player.id === currentPlayerId);
  if (currentIndex < 0) {
    return active[0].id;
  }
  return active[(currentIndex + 1) % active.length].id;
}

export function areAllPairsMatched(cards: CardStateInternal[]): boolean {
  return cards.length > 0 && cards.every((card) => card.isMatched);
}

export function buildRanking(players: PlayerStateInternal[], scoreKey: 'roundScore' | 'sessionScore'): RankingEntry[] {
  return [...players]
    .sort((left, right) => {
      if (right[scoreKey] !== left[scoreKey]) {
        return right[scoreKey] - left[scoreKey];
      }
      return left.seatIndex - right.seatIndex;
    })
    .map((player) => ({
      playerId: player.id,
      playerName: player.name,
      points: player[scoreKey],
    }));
}

export function getWinnerIds(ranking: RankingEntry[]): string[] {
  if (ranking.length === 0) {
    return [];
  }
  const topScore = ranking[0].points;
  return ranking.filter((entry) => entry.points === topScore).map((entry) => entry.playerId);
}

export function revealCardPair(cards: CardStateInternal[], cardIds: [string, string], value: boolean): void {
  const ids = new Set(cardIds);
  cards.forEach((card) => {
    if (ids.has(card.id) && !card.isMatched) {
      card.isFaceUp = value;
    }
  });
}

export function getVisibleUnmatchedCards(cards: CardStateInternal[]): CardStateInternal[] {
  return cards.filter((card) => card.isFaceUp && !card.isMatched);
}

export function resetRound(players: PlayerStateInternal[]): void {
  players.forEach((player) => {
    player.roundScore = 0;
    player.waitingNextRound = !player.connected;
  });
}

export function normalizeCardPair(firstCardKey: string, _secondCardKey: string): string {
  return firstCardKey;
}
