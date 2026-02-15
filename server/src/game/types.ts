import type { DeckTheme, PairCount, RoomStatus } from '@memoria/shared/protocol';

export interface PlayerStateInternal {
  id: string;
  name: string;
  connected: boolean;
  socketId: string | null;
  isHost: boolean;
  roundScore: number;
  sessionScore: number;
  seatIndex: number;
  waitingNextRound: boolean;
  reconnectExpiresAt: number | null;
}

export interface CardStateInternal {
  id: string;
  cardKey: string;
  isFaceUp: boolean;
  isMatched: boolean;
  matchedByPlayerId: string | null;
  matchedByLabel: string | null;
}

export interface PendingMismatch {
  firstCardId: string;
  secondCardId: string;
  currentPlayerId: string;
  nextPlayerId: string;
}

export interface RoomStateInternal {
  roomCode: string;
  pairCount: PairCount;
  selectedDeckTheme: DeckTheme;
  status: RoomStatus;
  roundNumber: number;
  hostPlayerId: string | null;
  turnPlayerId: string | null;
  players: PlayerStateInternal[];
  cards: CardStateInternal[];
  pendingMismatch: PendingMismatch | null;
  locked: boolean;
  nextSeatIndex: number;
}

export interface RoomMembership {
  roomCode: string;
  playerId: string;
}
