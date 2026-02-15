import { nanoid } from 'nanoid';
import {
  ROOM_CODE_MAX_LENGTH,
  ROOM_CODE_MIN_LENGTH,
  MAX_PLAYERS_PER_ROOM,
  MIN_PLAYERS_TO_START,
  RECONNECT_WINDOW_MS,
  type DeckTheme,
  type PairCount,
  type RankingEntry,
  type RoomErrorCode,
  type RoomStateView,
  type RoundEndedPayload,
} from '@memoria/shared/protocol';
import {
  areAllPairsMatched,
  buildRanking,
  createDeck,
  createRoomCode,
  getActiveTurnPlayerId,
  getNextHostPlayerId,
  getVisibleUnmatchedCards,
  getWinnerIds,
  normalizeCardPair,
  resetRound,
  revealCardPair,
  toRoomStateView,
  type RandomFn,
} from './game-engine.js';
import type { PendingMismatch, PlayerStateInternal, RoomMembership, RoomStateInternal } from './types.js';

export class RoomError extends Error {
  code: RoomErrorCode;

  constructor(code: RoomErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export interface MembershipChangeResult {
  roomCode: string;
  roomDeleted: boolean;
  hostChangedTo?: string;
  turnChangedTo?: string | null;
}

export interface DisconnectResult extends MembershipChangeResult {
  playerId: string;
  expiresAt: number;
}

export interface JoinRoomResult {
  roomCode: string;
  playerId: string;
  isHost: boolean;
  reconnected: boolean;
  joinedMidRound: boolean;
}

export interface FlipIgnoredResult {
  type: 'ignored';
  roomCode: string;
}

export interface FlipFirstResult {
  type: 'first';
  roomCode: string;
  firstCardId: string;
}

export interface FlipMatchResult {
  type: 'match';
  roomCode: string;
  firstCardId: string;
  secondCardId: string;
  playerId: string;
  pairKey: string;
  roundScore: number;
  sessionScore: number;
  roundEnded?: RoundEndedPayload;
}

export interface FlipMismatchResult {
  type: 'mismatch';
  roomCode: string;
  firstCardId: string;
  secondCardId: string;
  currentPlayerId: string;
  nextPlayerId: string;
}

export type FlipCardResult = FlipIgnoredResult | FlipFirstResult | FlipMatchResult | FlipMismatchResult;

export interface ResolveMismatchResult {
  roomCode: string;
  currentPlayerId: string;
  nextPlayerId: string;
}

export class RoomManager {
  private rooms = new Map<string, RoomStateInternal>();

  private socketMembership = new Map<string, RoomMembership>();

  private readonly manualRoomCodePattern = new RegExp(`^[A-Z0-9]{${ROOM_CODE_MIN_LENGTH},${ROOM_CODE_MAX_LENGTH}}$`);

  constructor(private readonly random: RandomFn = Math.random) {}

  createRoom(input: {
    socketId: string;
    playerName: string;
    pairCount: PairCount;
    deckTheme?: DeckTheme;
    playerId?: string;
    roomCode?: string;
  }): JoinRoomResult {
    let roomCode = createRoomCode(new Set(this.rooms.keys()));
    if (input.roomCode) {
      const normalizedRoomCode = input.roomCode.trim().toUpperCase();
      if (!this.manualRoomCodePattern.test(normalizedRoomCode)) {
        throw new RoomError(
          'BAD_REQUEST',
          `Codigo da sala invalido. Use de ${ROOM_CODE_MIN_LENGTH} a ${ROOM_CODE_MAX_LENGTH} caracteres alfanumericos.`
        );
      }
      if (this.rooms.has(normalizedRoomCode)) {
        throw new RoomError('BAD_REQUEST', 'Codigo da sala ja esta em uso.');
      }
      roomCode = normalizedRoomCode;
    }

    const room: RoomStateInternal = {
      roomCode,
      pairCount: input.pairCount,
      selectedDeckTheme: input.deckTheme ?? 'enchanted',
      status: 'lobby',
      roundNumber: 0,
      hostPlayerId: null,
      turnPlayerId: null,
      players: [],
      cards: [],
      pendingMismatch: null,
      locked: false,
      nextSeatIndex: 0,
    };

    const player = this.buildPlayer(room, input.playerName, input.socketId, false, input.playerId);
    room.players.push(player);
    room.hostPlayerId = player.id;
    player.isHost = true;

    this.rooms.set(roomCode, room);
    this.socketMembership.set(input.socketId, { roomCode, playerId: player.id });

    return {
      roomCode,
      playerId: player.id,
      isHost: true,
      reconnected: false,
      joinedMidRound: false,
    };
  }

  joinRoom(input: { socketId: string; roomCode: string; playerName: string; playerId?: string }): JoinRoomResult {
    const room = this.requireRoom(input.roomCode);
    let player = input.playerId ? room.players.find((item) => item.id === input.playerId) : undefined;
    let reconnected = false;

    if (player) {
      if (player.socketId && player.socketId !== input.socketId) {
        this.socketMembership.delete(player.socketId);
      }
      player.socketId = input.socketId;
      player.connected = true;
      player.reconnectExpiresAt = null;
      player.name = input.playerName;
      reconnected = true;
    } else {
      if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
        throw new RoomError('ROOM_FULL', 'Sala cheia. O limite e 4 jogadores.');
      }
      const joinedMidRound = room.status === 'in_round';
      player = this.buildPlayer(room, input.playerName, input.socketId, joinedMidRound, input.playerId);
      room.players.push(player);
    }

    this.socketMembership.set(input.socketId, { roomCode: room.roomCode, playerId: player.id });
    this.refreshHostFlags(room);

    return {
      roomCode: room.roomCode,
      playerId: player.id,
      isHost: player.isHost,
      reconnected,
      joinedMidRound: room.status === 'in_round' && player.waitingNextRound,
    };
  }

  enterRoom(input: {
    socketId: string;
    playerName: string;
    roomCode?: string;
    pairCount?: PairCount;
    deckTheme?: DeckTheme;
    playerId?: string;
  }): JoinRoomResult {
    const normalizedRoomCode = input.roomCode?.trim().toUpperCase();
    if (normalizedRoomCode) {
      if (this.rooms.has(normalizedRoomCode)) {
        return this.joinRoom({
          socketId: input.socketId,
          roomCode: normalizedRoomCode,
          playerName: input.playerName,
          playerId: input.playerId,
        });
      }
      if (input.playerId) {
        throw new RoomError('ROOM_NOT_FOUND', 'Sala nao encontrada para reconexao.');
      }
      return this.createRoom({
        socketId: input.socketId,
        roomCode: normalizedRoomCode,
        playerName: input.playerName,
        pairCount: input.pairCount ?? 8,
        deckTheme: input.deckTheme ?? 'enchanted',
      });
    }

    if (input.playerId) {
      throw new RoomError('BAD_REQUEST', 'Codigo da sala obrigatorio para reconexao.');
    }

    return this.createRoom({
      socketId: input.socketId,
      playerName: input.playerName,
      pairCount: input.pairCount ?? 8,
      deckTheme: input.deckTheme ?? 'enchanted',
    });
  }

  leaveRoom(socketId: string): MembershipChangeResult | null {
    const membership = this.socketMembership.get(socketId);
    if (!membership) {
      return null;
    }
    this.socketMembership.delete(socketId);

    const room = this.rooms.get(membership.roomCode);
    if (!room) {
      return null;
    }

    const playerIndex = room.players.findIndex((player) => player.id === membership.playerId);
    if (playerIndex < 0) {
      return null;
    }

    const [removed] = room.players.splice(playerIndex, 1);
    if (removed.socketId && removed.socketId !== socketId) {
      this.socketMembership.delete(removed.socketId);
    }

    return this.rebalanceRoomAfterPlayerRemoved(room, removed.id);
  }

  disconnectSocket(socketId: string): DisconnectResult | null {
    const membership = this.socketMembership.get(socketId);
    if (!membership) {
      return null;
    }
    this.socketMembership.delete(socketId);

    const room = this.rooms.get(membership.roomCode);
    if (!room) {
      return null;
    }
    const player = room.players.find((item) => item.id === membership.playerId);
    if (!player) {
      return null;
    }

    player.connected = false;
    player.socketId = null;
    player.reconnectExpiresAt = Date.now() + RECONNECT_WINDOW_MS;

    const hostChangedTo = player.isHost ? this.applyHostRotation(room) : undefined;
    const turnChangedTo = this.resolveTurnAfterAvailabilityChange(room, player.id);
    this.updatePendingMismatchTurn(room);

    return {
      roomCode: room.roomCode,
      roomDeleted: false,
      playerId: player.id,
      expiresAt: player.reconnectExpiresAt,
      hostChangedTo,
      turnChangedTo,
    };
  }

  expireDisconnectedPlayer(roomCode: string, playerId: string): MembershipChangeResult | null {
    const room = this.rooms.get(roomCode);
    if (!room) {
      return null;
    }

    const playerIndex = room.players.findIndex((player) => player.id === playerId);
    if (playerIndex < 0) {
      return null;
    }
    const player = room.players[playerIndex];
    if (player.connected || !player.reconnectExpiresAt || player.reconnectExpiresAt > Date.now()) {
      return null;
    }

    room.players.splice(playerIndex, 1);
    return this.rebalanceRoomAfterPlayerRemoved(room, player.id);
  }

  kickPlayer(hostSocketId: string, targetPlayerId: string): (MembershipChangeResult & { targetSocketId: string | null }) | null {
    const hostMembership = this.socketMembership.get(hostSocketId);
    if (!hostMembership) {
      throw new RoomError('ROOM_NOT_FOUND', 'Voce nao esta em nenhuma sala.');
    }
    const room = this.requireRoom(hostMembership.roomCode);

    if (room.hostPlayerId !== hostMembership.playerId) {
      throw new RoomError('NOT_HOST', 'Somente o anfitriao pode expulsar jogadores.');
    }
    if (targetPlayerId === hostMembership.playerId) {
      throw new RoomError('BAD_REQUEST', 'O anfitriao nao pode se expulsar.');
    }

    const playerIndex = room.players.findIndex((player) => player.id === targetPlayerId);
    if (playerIndex < 0) {
      throw new RoomError('PLAYER_NOT_FOUND', 'Jogador nao encontrado.');
    }
    const [removed] = room.players.splice(playerIndex, 1);
    if (removed.socketId) {
      this.socketMembership.delete(removed.socketId);
    }

    const summary = this.rebalanceRoomAfterPlayerRemoved(room, removed.id);
    return { ...summary, targetSocketId: removed.socketId };
  }

  startRound(hostSocketId: string): MembershipChangeResult {
    const room = this.requireHostRoom(hostSocketId);
    if (room.status !== 'lobby') {
      throw new RoomError('GAME_ALREADY_ACTIVE', 'A rodada inicial so pode ser iniciada no lobby.');
    }
    return this.openRound(room);
  }

  startNewRound(hostSocketId: string): MembershipChangeResult {
    const room = this.requireHostRoom(hostSocketId);
    if (room.status !== 'round_end') {
      throw new RoomError('GAME_NOT_ACTIVE', 'Nova rodada so pode iniciar apos o fim da rodada anterior.');
    }
    return this.openRound(room);
  }

  endSession(hostSocketId: string): { roomCode: string; rankingSessionFinal: RankingEntry[]; socketIds: string[] } {
    const room = this.requireHostRoom(hostSocketId);
    const rankingSessionFinal = buildRanking(room.players, 'sessionScore');
    const socketIds = room.players.map((player) => player.socketId).filter(Boolean) as string[];
    room.players.forEach((player) => {
      if (player.socketId) {
        this.socketMembership.delete(player.socketId);
      }
    });
    this.rooms.delete(room.roomCode);
    return {
      roomCode: room.roomCode,
      rankingSessionFinal,
      socketIds,
    };
  }

  flipCard(socketId: string, cardId: string): FlipCardResult {
    const membership = this.socketMembership.get(socketId);
    if (!membership) {
      throw new RoomError('ROOM_NOT_FOUND', 'Voce nao esta em nenhuma sala.');
    }
    const room = this.requireRoom(membership.roomCode);
    const player = this.requirePlayer(room, membership.playerId);

    if (room.status !== 'in_round') {
      throw new RoomError('GAME_NOT_ACTIVE', 'Nenhuma rodada em andamento.');
    }
    if (!player.connected || player.waitingNextRound || room.turnPlayerId !== player.id) {
      throw new RoomError('NOT_YOUR_TURN', 'Nao e sua vez.');
    }
    if (room.locked) {
      return { type: 'ignored', roomCode: room.roomCode };
    }

    const card = room.cards.find((item) => item.id === cardId);
    if (!card || card.isMatched || card.isFaceUp) {
      return { type: 'ignored', roomCode: room.roomCode };
    }

    card.isFaceUp = true;
    const visible = getVisibleUnmatchedCards(room.cards);

    if (visible.length === 1) {
      return {
        type: 'first',
        roomCode: room.roomCode,
        firstCardId: visible[0].id,
      };
    }
    if (visible.length !== 2) {
      return { type: 'ignored', roomCode: room.roomCode };
    }

    const [firstCard, secondCard] = visible;
    room.locked = true;

    if (firstCard.cardKey === secondCard.cardKey) {
      const matchedByLabel = this.buildMatchedByLabel(room, player);
      firstCard.isMatched = true;
      firstCard.matchedByPlayerId = player.id;
      firstCard.matchedByLabel = matchedByLabel;
      secondCard.isMatched = true;
      secondCard.matchedByPlayerId = player.id;
      secondCard.matchedByLabel = matchedByLabel;
      room.locked = false;
      room.pendingMismatch = null;

      player.roundScore += 1;
      player.sessionScore += 1;

      let roundEnded: RoundEndedPayload | undefined;
      if (areAllPairsMatched(room.cards)) {
        room.status = 'round_end';
        room.turnPlayerId = null;
        const rankingRound = buildRanking(room.players, 'roundScore');
        const rankingSession = buildRanking(room.players, 'sessionScore');
        roundEnded = {
          rankingRound,
          rankingSession,
          winnerIds: getWinnerIds(rankingRound),
        };
      }

      return {
        type: 'match',
        roomCode: room.roomCode,
        firstCardId: firstCard.id,
        secondCardId: secondCard.id,
        playerId: player.id,
        pairKey: normalizeCardPair(firstCard.cardKey, secondCard.cardKey),
        roundScore: player.roundScore,
        sessionScore: player.sessionScore,
        roundEnded,
      };
    }

    const nextPlayerId = getActiveTurnPlayerId(room.players, player.id) ?? player.id;
    room.pendingMismatch = {
      firstCardId: firstCard.id,
      secondCardId: secondCard.id,
      currentPlayerId: player.id,
      nextPlayerId,
    };

    return {
      type: 'mismatch',
      roomCode: room.roomCode,
      firstCardId: firstCard.id,
      secondCardId: secondCard.id,
      currentPlayerId: player.id,
      nextPlayerId,
    };
  }

  resolveMismatch(roomCode: string): ResolveMismatchResult | null {
    const room = this.rooms.get(roomCode);
    if (!room || !room.pendingMismatch) {
      return null;
    }

    const pending: PendingMismatch = room.pendingMismatch;
    revealCardPair(room.cards, [pending.firstCardId, pending.secondCardId], false);
    room.pendingMismatch = null;
    room.locked = false;

    const nextPlayerId =
      this.getActivePlayerById(room, pending.nextPlayerId)?.id ??
      getActiveTurnPlayerId(room.players, pending.currentPlayerId) ??
      pending.currentPlayerId;
    room.turnPlayerId = nextPlayerId;

    return {
      roomCode,
      currentPlayerId: pending.currentPlayerId,
      nextPlayerId,
    };
  }

  getRoomView(roomCode: string): RoomStateView | null {
    const room = this.rooms.get(roomCode);
    return room ? toRoomStateView(room) : null;
  }

  getRoomCodeBySocket(socketId: string): string | null {
    return this.socketMembership.get(socketId)?.roomCode ?? null;
  }

  getSocketId(roomCode: string, playerId: string): string | null {
    const room = this.rooms.get(roomCode);
    const player = room?.players.find((item) => item.id === playerId);
    return player?.socketId ?? null;
  }

  private openRound(room: RoomStateInternal): MembershipChangeResult {
    const connectedPlayers = room.players.filter((player) => player.connected);
    if (connectedPlayers.length < MIN_PLAYERS_TO_START) {
      throw new RoomError('NOT_ENOUGH_PLAYERS', 'Sao necessarios ao menos 2 jogadores conectados para iniciar.');
    }

    resetRound(room.players);
    room.cards = createDeck({
      pairCount: room.pairCount,
      deckTheme: room.selectedDeckTheme,
      random: this.random,
    });
    room.pendingMismatch = null;
    room.locked = false;
    room.status = 'in_round';
    room.roundNumber += 1;
    room.turnPlayerId = getActiveTurnPlayerId(room.players, null);

    return {
      roomCode: room.roomCode,
      roomDeleted: false,
      turnChangedTo: room.turnPlayerId,
    };
  }

  private buildPlayer(
    room: RoomStateInternal,
    playerName: string,
    socketId: string,
    waitingNextRound: boolean,
    playerId?: string
  ): PlayerStateInternal {
    const id = playerId ?? nanoid(10);
    const player: PlayerStateInternal = {
      id,
      name: playerName,
      connected: true,
      socketId,
      isHost: false,
      roundScore: 0,
      sessionScore: 0,
      seatIndex: room.nextSeatIndex,
      waitingNextRound,
      reconnectExpiresAt: null,
    };
    room.nextSeatIndex += 1;
    return player;
  }

  private rebalanceRoomAfterPlayerRemoved(room: RoomStateInternal, removedPlayerId: string): MembershipChangeResult {
    if (room.players.length === 0) {
      this.rooms.delete(room.roomCode);
      return {
        roomCode: room.roomCode,
        roomDeleted: true,
      };
    }

    const hostChangedTo = this.applyHostRotation(room);
    const turnChangedTo = this.resolveTurnAfterAvailabilityChange(room, removedPlayerId);
    this.updatePendingMismatchTurn(room);

    return {
      roomCode: room.roomCode,
      roomDeleted: false,
      hostChangedTo,
      turnChangedTo,
    };
  }

  private resolveTurnAfterAvailabilityChange(room: RoomStateInternal, affectedPlayerId: string): string | null | undefined {
    if (room.status !== 'in_round') {
      return undefined;
    }
    const isAffectedTurn = room.turnPlayerId === affectedPlayerId;
    const hasCurrentTurnActive = room.turnPlayerId
      ? Boolean(this.getActivePlayerById(room, room.turnPlayerId))
      : false;

    if (!isAffectedTurn && hasCurrentTurnActive) {
      return undefined;
    }

    const previousTurn = room.turnPlayerId;
    const nextTurn = getActiveTurnPlayerId(room.players, affectedPlayerId);
    room.turnPlayerId = nextTurn;
    if (previousTurn === nextTurn) {
      return undefined;
    }
    return nextTurn;
  }

  private updatePendingMismatchTurn(room: RoomStateInternal): void {
    if (!room.pendingMismatch) {
      return;
    }
    const currentExists = this.getActivePlayerById(room, room.pendingMismatch.currentPlayerId);
    if (!currentExists) {
      room.pendingMismatch.currentPlayerId =
        getActiveTurnPlayerId(room.players, room.pendingMismatch.currentPlayerId) ??
        room.pendingMismatch.currentPlayerId;
    }
    room.pendingMismatch.nextPlayerId =
      getActiveTurnPlayerId(room.players, room.pendingMismatch.currentPlayerId) ??
      room.pendingMismatch.currentPlayerId;
  }

  private applyHostRotation(room: RoomStateInternal): string | undefined {
    const previousHost = room.hostPlayerId;
    const nextHost = getNextHostPlayerId(room.players);
    room.hostPlayerId = nextHost;
    this.refreshHostFlags(room);
    return previousHost !== nextHost ? nextHost ?? undefined : undefined;
  }

  private refreshHostFlags(room: RoomStateInternal): void {
    room.players.forEach((player) => {
      player.isHost = Boolean(room.hostPlayerId && player.id === room.hostPlayerId);
    });
  }

  private requireHostRoom(socketId: string): RoomStateInternal {
    const membership = this.socketMembership.get(socketId);
    if (!membership) {
      throw new RoomError('ROOM_NOT_FOUND', 'Voce nao esta em nenhuma sala.');
    }
    const room = this.requireRoom(membership.roomCode);
    if (room.hostPlayerId !== membership.playerId) {
      throw new RoomError('NOT_HOST', 'Somente o anfitriao pode executar esta acao.');
    }
    return room;
  }

  private requireRoom(roomCode: string): RoomStateInternal {
    const room = this.rooms.get(roomCode);
    if (!room) {
      throw new RoomError('ROOM_NOT_FOUND', 'Sala nao encontrada.');
    }
    return room;
  }

  private requirePlayer(room: RoomStateInternal, playerId: string): PlayerStateInternal {
    const player = room.players.find((item) => item.id === playerId);
    if (!player) {
      throw new RoomError('PLAYER_NOT_FOUND', 'Jogador nao encontrado.');
    }
    return player;
  }

  private getActivePlayerById(room: RoomStateInternal, playerId: string): PlayerStateInternal | null {
    return room.players.find((player) => player.id === playerId && player.connected && !player.waitingNextRound) ?? null;
  }

  private buildMatchedByLabel(room: RoomStateInternal, player: PlayerStateInternal): string {
    const targetName = player.name.trim().toLowerCase();
    const playersWithSameName = room.players
      .filter((roomPlayer) => roomPlayer.name.trim().toLowerCase() === targetName)
      .sort((left, right) => left.seatIndex - right.seatIndex);

    if (playersWithSameName.length <= 1) {
      return player.name;
    }

    const labelIndex = playersWithSameName.findIndex((roomPlayer) => roomPlayer.id === player.id);
    return `${player.name} #${labelIndex >= 0 ? labelIndex + 1 : 1}`;
  }
}
