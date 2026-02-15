import { describe, expect, it } from 'vitest';
import { RoomError, RoomManager } from '../src/game/room-manager.js';
import type { CardStateInternal, RoomStateInternal } from '../src/game/types.js';

function getInternalRoom(manager: RoomManager, roomCode: string): RoomStateInternal {
  const internal = manager as unknown as { rooms: Map<string, RoomStateInternal> };
  const room = internal.rooms.get(roomCode);
  if (!room) {
    throw new Error(`Sala ${roomCode} nao encontrada`);
  }
  return room;
}

function findAnyMatchingPair(cards: CardStateInternal[]): [CardStateInternal, CardStateInternal] {
  const byKey = new Map<string, CardStateInternal[]>();
  cards.forEach((card) => {
    const list = byKey.get(card.cardKey) ?? [];
    list.push(card);
    byKey.set(card.cardKey, list);
  });
  const pair = [...byKey.values()].find((list) => list.length >= 2);
  if (!pair) {
    throw new Error('Nao encontrou par no deck.');
  }
  return [pair[0], pair[1]];
}

function findAnyMismatch(cards: CardStateInternal[]): [CardStateInternal, CardStateInternal] {
  const first = cards[0];
  const second = cards.find((card) => card.cardKey !== first.cardKey);
  if (!first || !second) {
    throw new Error('Nao encontrou cartas para mismatch.');
  }
  return [first, second];
}

describe('room-manager enter-room join-or-create flow', () => {
  it('cria sala automaticamente sem codigo no enterRoom', () => {
    const manager = new RoomManager();
    const joined = manager.enterRoom({
      socketId: 'socket-host',
      playerName: 'Host',
      pairCount: 8,
      deckTheme: 'fairy_garden',
    });

    expect(joined.isHost).toBe(true);
    expect(joined.roomCode).toHaveLength(6);
    const room = manager.getRoomView(joined.roomCode);
    expect(room?.selectedDeckTheme).toBe('fairy_garden');
  });

  it('cria sala com codigo manual e entra como anfitriao', () => {
    const manager = new RoomManager();
    const joined = manager.enterRoom({
      socketId: 'socket-host',
      playerName: 'Host',
      roomCode: 'abc123xyz',
      pairCount: 12,
      deckTheme: 'castle_party',
    });

    expect(joined.roomCode).toBe('ABC123XYZ');
    expect(joined.isHost).toBe(true);
    const room = manager.getRoomView(joined.roomCode);
    expect(room?.pairCount).toBe(12);
    expect(room?.selectedDeckTheme).toBe('castle_party');
  });

  it('entra em sala existente quando codigo ja existe', () => {
    const manager = new RoomManager();
    const hostJoined = manager.enterRoom({
      socketId: 'socket-host',
      playerName: 'Host',
      roomCode: 'SALA77',
      pairCount: 8,
    });

    const secondJoined = manager.enterRoom({
      socketId: 'socket-player',
      playerName: 'Player',
      roomCode: 'sala77',
      pairCount: 18,
      deckTheme: 'fairy_garden',
    });

    expect(secondJoined.roomCode).toBe(hostJoined.roomCode);
    expect(secondJoined.isHost).toBe(false);
    const room = manager.getRoomView(hostJoined.roomCode);
    expect(room?.pairCount).toBe(8);
    expect(room?.selectedDeckTheme).toBe('enchanted');
  });

  it('usa tema padrao enchanted quando criacao via enterRoom nao envia deckTheme', () => {
    const manager = new RoomManager();
    const joined = manager.enterRoom({
      socketId: 'socket-host',
      playerName: 'Host',
      pairCount: 8,
    });

    const room = manager.getRoomView(joined.roomCode);
    expect(room?.selectedDeckTheme).toBe('enchanted');
  });

  it('mantem tema da sessao nas novas rodadas', () => {
    const manager = new RoomManager();
    const hostSocket = 'socket-host';
    const playerSocket = 'socket-player';
    const joined = manager.createRoom({
      socketId: hostSocket,
      playerName: 'Host',
      pairCount: 5,
      deckTheme: 'castle_party',
    });
    manager.joinRoom({
      socketId: playerSocket,
      playerName: 'Player',
      roomCode: joined.roomCode,
    });

    manager.startRound(hostSocket);
    const duringRound = manager.getRoomView(joined.roomCode);
    expect(duringRound?.selectedDeckTheme).toBe('castle_party');

    const roomState = manager.getRoomView(joined.roomCode);
    expect(roomState?.cards.length).toBe(10);
  });

  it('falha ao criar sala com codigo manual invalido', () => {
    const manager = new RoomManager();
    expect(() =>
      manager.createRoom({
        socketId: 'socket-host',
        playerName: 'Host',
        roomCode: 'AB',
        pairCount: 8,
      })
    ).toThrowError(RoomError);
  });

  it('falha ao criar sala com codigo manual duplicado', () => {
    const manager = new RoomManager();
    manager.createRoom({
      socketId: 'socket-host',
      playerName: 'Host',
      roomCode: 'SALA99',
      pairCount: 8,
    });

    try {
      manager.createRoom({
        socketId: 'socket-2',
        playerName: 'Outro',
        roomCode: 'SALA99',
        pairCount: 8,
      });
      throw new Error('esperava RoomError');
    } catch (error) {
      expect(error).toBeInstanceOf(RoomError);
      expect((error as RoomError).code).toBe('BAD_REQUEST');
    }
  });

  it('nao recria sala automaticamente em reconexao com playerId quando sala nao existe', () => {
    const manager = new RoomManager();

    expect(() =>
      manager.enterRoom({
        socketId: 'socket-reconnect',
        playerName: 'Host',
        roomCode: 'AAAAAA',
        playerId: 'player-123',
      })
    ).toThrowError(RoomError);
  });
});

describe('room-manager matched card owner metadata', () => {
  it('marca matchedByPlayerId e matchedByLabel no match', () => {
    const manager = new RoomManager();
    const hostSocket = 'socket-host';
    const guestSocket = 'socket-guest';
    const hostJoined = manager.createRoom({
      socketId: hostSocket,
      playerName: 'Ana',
      pairCount: 5,
      deckTheme: 'enchanted',
    });
    manager.joinRoom({
      socketId: guestSocket,
      playerName: 'Bia',
      roomCode: hostJoined.roomCode,
    });
    manager.startRound(hostSocket);

    const room = getInternalRoom(manager, hostJoined.roomCode);
    const [first, second] = findAnyMatchingPair(room.cards);

    manager.flipCard(hostSocket, first.id);
    const result = manager.flipCard(hostSocket, second.id);
    expect(result.type).toBe('match');

    const roomView = manager.getRoomView(hostJoined.roomCode);
    const matched = roomView?.cards.filter((card) => card.id === first.id || card.id === second.id) ?? [];
    expect(matched).toHaveLength(2);
    matched.forEach((card) => {
      expect(card.isMatched).toBe(true);
      expect(card.matchedByPlayerId).toBe(hostJoined.playerId);
      expect(card.matchedByLabel).toBe('Ana');
    });
  });

  it('mismatch nao define dono do par', () => {
    const manager = new RoomManager();
    const hostSocket = 'socket-host';
    const guestSocket = 'socket-guest';
    const hostJoined = manager.createRoom({
      socketId: hostSocket,
      playerName: 'Ana',
      pairCount: 5,
      deckTheme: 'enchanted',
    });
    manager.joinRoom({
      socketId: guestSocket,
      playerName: 'Bia',
      roomCode: hostJoined.roomCode,
    });
    manager.startRound(hostSocket);

    const room = getInternalRoom(manager, hostJoined.roomCode);
    const [first, second] = findAnyMismatch(room.cards);

    manager.flipCard(hostSocket, first.id);
    const result = manager.flipCard(hostSocket, second.id);
    expect(result.type).toBe('mismatch');

    expect(first.matchedByPlayerId).toBeNull();
    expect(first.matchedByLabel).toBeNull();
    expect(second.matchedByPlayerId).toBeNull();
    expect(second.matchedByLabel).toBeNull();
  });

  it('nova rodada limpa metadados de dono nas cartas', () => {
    const manager = new RoomManager();
    const hostSocket = 'socket-host';
    const guestSocket = 'socket-guest';
    const hostJoined = manager.createRoom({
      socketId: hostSocket,
      playerName: 'Ana',
      pairCount: 5,
      deckTheme: 'enchanted',
    });
    manager.joinRoom({
      socketId: guestSocket,
      playerName: 'Bia',
      roomCode: hostJoined.roomCode,
    });
    manager.startRound(hostSocket);

    const room = getInternalRoom(manager, hostJoined.roomCode);
    const byKey = new Map<string, CardStateInternal[]>();
    room.cards.forEach((card) => {
      const list = byKey.get(card.cardKey) ?? [];
      list.push(card);
      byKey.set(card.cardKey, list);
    });

    byKey.forEach((pairCards) => {
      manager.flipCard(hostSocket, pairCards[0].id);
      const result = manager.flipCard(hostSocket, pairCards[1].id);
      expect(result.type).toBe('match');
    });

    const endedRound = manager.getRoomView(hostJoined.roomCode);
    expect(endedRound?.status).toBe('round_end');
    expect(
      endedRound?.cards.some((card) => card.isMatched && Boolean(card.matchedByPlayerId) && Boolean(card.matchedByLabel))
    ).toBe(true);

    manager.startNewRound(hostSocket);

    const nextRound = manager.getRoomView(hostJoined.roomCode);
    expect(nextRound?.status).toBe('in_round');
    nextRound?.cards.forEach((card) => {
      expect(card.isMatched).toBe(false);
      expect(card.matchedByPlayerId).toBeUndefined();
      expect(card.matchedByLabel).toBeUndefined();
    });
  });

  it('nomes duplicados usam sufixo por seatIndex', () => {
    const manager = new RoomManager();
    const hostSocket = 'socket-host';
    const secondSocket = 'socket-2';
    const hostJoined = manager.createRoom({
      socketId: hostSocket,
      playerName: 'Ana',
      pairCount: 5,
      deckTheme: 'enchanted',
    });
    const secondJoined = manager.joinRoom({
      socketId: secondSocket,
      playerName: 'ana',
      roomCode: hostJoined.roomCode,
    });
    manager.startRound(hostSocket);

    const room = getInternalRoom(manager, hostJoined.roomCode);
    const [mismatchFirst, mismatchSecond] = findAnyMismatch(room.cards);
    manager.flipCard(hostSocket, mismatchFirst.id);
    const mismatchResult = manager.flipCard(hostSocket, mismatchSecond.id);
    expect(mismatchResult.type).toBe('mismatch');
    manager.resolveMismatch(hostJoined.roomCode);

    const [pairFirst, pairSecond] = findAnyMatchingPair(room.cards);
    manager.flipCard(secondSocket, pairFirst.id);
    const matchResult = manager.flipCard(secondSocket, pairSecond.id);
    expect(matchResult.type).toBe('match');

    const roomView = manager.getRoomView(hostJoined.roomCode);
    const matchedCards = roomView?.cards.filter((card) => card.id === pairFirst.id || card.id === pairSecond.id) ?? [];
    expect(matchedCards).toHaveLength(2);
    matchedCards.forEach((card) => {
      expect(card.matchedByPlayerId).toBe(secondJoined.playerId);
      expect(card.matchedByLabel).toBe('ana #2');
    });
  });

  it('label de dono permanece estavel mesmo apos jogador sair', () => {
    const manager = new RoomManager();
    const hostSocket = 'socket-host';
    const guestSocket = 'socket-guest';
    const hostJoined = manager.createRoom({
      socketId: hostSocket,
      playerName: 'Ana',
      pairCount: 5,
      deckTheme: 'enchanted',
    });
    manager.joinRoom({
      socketId: guestSocket,
      playerName: 'Bia',
      roomCode: hostJoined.roomCode,
    });
    manager.startRound(hostSocket);

    const room = getInternalRoom(manager, hostJoined.roomCode);
    const [first, second] = findAnyMatchingPair(room.cards);
    manager.flipCard(hostSocket, first.id);
    const matchResult = manager.flipCard(hostSocket, second.id);
    expect(matchResult.type).toBe('match');

    manager.leaveRoom(hostSocket);

    const roomView = manager.getRoomView(hostJoined.roomCode);
    const matchedCards = roomView?.cards.filter((card) => card.id === first.id || card.id === second.id) ?? [];
    expect(matchedCards).toHaveLength(2);
    matchedCards.forEach((card) => {
      expect(card.matchedByPlayerId).toBe(hostJoined.playerId);
      expect(card.matchedByLabel).toBe('Ana');
    });
  });
});
