import { describe, expect, it } from 'vitest';
import {
  createDeck,
  buildRanking,
  getActiveTurnPlayerId,
  areAllPairsMatched,
  shuffle,
  type RandomFn,
} from '../src/game/game-engine.js';
import type { CardStateInternal, PlayerStateInternal } from '../src/game/types.js';

function makePlayer(id: string, seatIndex: number, options?: Partial<PlayerStateInternal>): PlayerStateInternal {
  return {
    id,
    name: `P${id}`,
    connected: true,
    socketId: id,
    isHost: seatIndex === 0,
    roundScore: 0,
    sessionScore: 0,
    seatIndex,
    waitingNextRound: false,
    reconnectExpiresAt: null,
    ...options,
  };
}

describe('game-engine', () => {
  it('createDeck cria duas cartas por par', () => {
    const deck = createDeck({
      pairCount: 8,
      deckTheme: 'enchanted',
    });
    expect(deck).toHaveLength(16);
    const byTheme = deck.reduce<Record<string, number>>((acc, card) => {
      acc[card.cardKey] = (acc[card.cardKey] ?? 0) + 1;
      return acc;
    }, {});
    Object.values(byTheme).forEach((count) => {
      expect(count).toBe(2);
    });
  });

  it('createDeck usa somente cartas do baralho selecionado', () => {
    const deck = createDeck({
      pairCount: 5,
      deckTheme: 'fairy_garden',
    });
    const invalid = deck.find((card) => card.cardKey === 'unicorn' || card.cardKey === 'cake');
    expect(invalid).toBeUndefined();
  });

  it('shuffle aceita RNG injetavel', () => {
    const randomValues = [0.3, 0.9, 0.1, 0.5];
    let pointer = 0;
    const random: RandomFn = () => {
      const value = randomValues[pointer] ?? 0.5;
      pointer += 1;
      return value;
    };
    const result = shuffle([1, 2, 3, 4], random);
    expect(result).toEqual([4, 1, 3, 2]);
  });

  it('getActiveTurnPlayerId pula desconectados e aguardando proxima rodada', () => {
    const players = [
      makePlayer('1', 0, { connected: false }),
      makePlayer('2', 1),
      makePlayer('3', 2, { waitingNextRound: true }),
      makePlayer('4', 3),
    ];

    expect(getActiveTurnPlayerId(players, null)).toBe('2');
    expect(getActiveTurnPlayerId(players, '2')).toBe('4');
  });

  it('buildRanking ordena por score e desempata por seat', () => {
    const players = [
      makePlayer('1', 0, { sessionScore: 3 }),
      makePlayer('2', 1, { sessionScore: 5 }),
      makePlayer('3', 2, { sessionScore: 3 }),
    ];
    const ranking = buildRanking(players, 'sessionScore');
    expect(ranking.map((item) => item.playerId)).toEqual(['2', '1', '3']);
  });

  it('areAllPairsMatched detecta fim da rodada', () => {
    const cards: CardStateInternal[] = [
      {
        id: 'a',
        cardKey: 'unicorn',
        isFaceUp: true,
        isMatched: true,
        matchedByPlayerId: 'player-a',
        matchedByLabel: 'Ana',
      },
      {
        id: 'b',
        cardKey: 'unicorn',
        isFaceUp: true,
        isMatched: true,
        matchedByPlayerId: 'player-a',
        matchedByLabel: 'Ana',
      },
    ];
    expect(areAllPairsMatched(cards)).toBe(true);
    cards[1].isMatched = false;
    expect(areAllPairsMatched(cards)).toBe(false);
  });
});
