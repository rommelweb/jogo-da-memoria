import { z } from 'zod';

export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_MIN_LENGTH = 3;
export const ROOM_CODE_MAX_LENGTH = 10;
export const MAX_PLAYERS_PER_ROOM = 4;
export const MIN_PLAYERS_TO_START = 2;
export const RECONNECT_WINDOW_MS = 60_000;
export const MISMATCH_HIDE_DELAY_MS = 1_000;

export const PAIR_COUNTS = [5, 8, 12, 18] as const;
export type PairCount = (typeof PAIR_COUNTS)[number];

export const DECK_THEMES = ['enchanted', 'fairy_garden', 'castle_party'] as const;
export type DeckTheme = (typeof DECK_THEMES)[number];

export interface DeckMeta {
  title: string;
  subtitle: string;
  previewAssetPath: string;
}

export const DECK_THEME_META: Record<DeckTheme, DeckMeta> = {
  enchanted: {
    title: 'Encantado',
    subtitle: 'Castelo real e magia dourada',
    previewAssetPath: '/cards/enchanted/unicorn.svg',
  },
  fairy_garden: {
    title: 'Fadas',
    subtitle: 'Natureza brilhante e reino das fadas',
    previewAssetPath: '/cards/fairy_garden/fairy.svg',
  },
  castle_party: {
    title: 'Festa',
    subtitle: 'Festa no castelo com doces e confete',
    previewAssetPath: '/cards/castle_party/cake.svg',
  },
};

export type CardKey = string;

export interface CardDefinition {
  cardKey: CardKey;
  label: string;
  assetPath: string;
}

export const CARD_CATALOG: Record<DeckTheme, CardDefinition[]> = {
  enchanted: [
    { cardKey: 'unicorn', label: 'Unicornio real', assetPath: '/cards/enchanted/unicorn.svg' },
    { cardKey: 'princess', label: 'Princesa', assetPath: '/cards/enchanted/princess.svg' },
    { cardKey: 'castle', label: 'Castelo magico', assetPath: '/cards/enchanted/castle.svg' },
    { cardKey: 'crown', label: 'Coroa dourada', assetPath: '/cards/enchanted/crown.svg' },
    { cardKey: 'wand', label: 'Varinha encantada', assetPath: '/cards/enchanted/wand.svg' },
    { cardKey: 'carriage', label: 'Carruagem real', assetPath: '/cards/enchanted/carriage.svg' },
    { cardKey: 'gem', label: 'Joia do reino', assetPath: '/cards/enchanted/gem.svg' },
    { cardKey: 'mirror', label: 'Espelho magico', assetPath: '/cards/enchanted/mirror.svg' },
    { cardKey: 'tiara', label: 'Tiara', assetPath: '/cards/enchanted/tiara.svg' },
    { cardKey: 'rose', label: 'Rosa real', assetPath: '/cards/enchanted/rose.svg' },
    { cardKey: 'key', label: 'Chave do castelo', assetPath: '/cards/enchanted/key.svg' },
    { cardKey: 'pegasus', label: 'Pegaso', assetPath: '/cards/enchanted/pegasus.svg' },
    { cardKey: 'book', label: 'Livro de feiticos', assetPath: '/cards/enchanted/book.svg' },
    { cardKey: 'heart', label: 'Coracao cristal', assetPath: '/cards/enchanted/heart.svg' },
    { cardKey: 'star', label: 'Estrela real', assetPath: '/cards/enchanted/star.svg' },
    { cardKey: 'swan', label: 'Cisne encantado', assetPath: '/cards/enchanted/swan.svg' },
    { cardKey: 'mooncat', label: 'Gatinho lunar', assetPath: '/cards/enchanted/mooncat.svg' },
    { cardKey: 'lantern', label: 'Lanterna magica', assetPath: '/cards/enchanted/lantern.svg' },
  ],
  fairy_garden: [
    { cardKey: 'fairy', label: 'Fada brilhante', assetPath: '/cards/fairy_garden/fairy.svg' },
    { cardKey: 'butterfly', label: 'Borboleta', assetPath: '/cards/fairy_garden/butterfly.svg' },
    { cardKey: 'flower', label: 'Flor magica', assetPath: '/cards/fairy_garden/flower.svg' },
    { cardKey: 'mushroom', label: 'Cogumelo encantado', assetPath: '/cards/fairy_garden/mushroom.svg' },
    { cardKey: 'firefly', label: 'Vaga-lume', assetPath: '/cards/fairy_garden/firefly.svg' },
    { cardKey: 'rainbow', label: 'Arco-iris', assetPath: '/cards/fairy_garden/rainbow.svg' },
    { cardKey: 'leaf', label: 'Folha magica', assetPath: '/cards/fairy_garden/leaf.svg' },
    { cardKey: 'ladybug', label: 'Joaninha', assetPath: '/cards/fairy_garden/ladybug.svg' },
    { cardKey: 'bird', label: 'Passaro do jardim', assetPath: '/cards/fairy_garden/bird.svg' },
    { cardKey: 'dew', label: 'Gota de orvalho', assetPath: '/cards/fairy_garden/dew.svg' },
    { cardKey: 'moon', label: 'Lua suave', assetPath: '/cards/fairy_garden/moon.svg' },
    { cardKey: 'sun', label: 'Raio de sol', assetPath: '/cards/fairy_garden/sun.svg' },
    { cardKey: 'clover', label: 'Trevo da sorte', assetPath: '/cards/fairy_garden/clover.svg' },
    { cardKey: 'treehouse', label: 'Casa na arvore', assetPath: '/cards/fairy_garden/treehouse.svg' },
    { cardKey: 'gate', label: 'Portao do jardim', assetPath: '/cards/fairy_garden/gate.svg' },
    { cardKey: 'lily', label: 'Lirio do lago', assetPath: '/cards/fairy_garden/lily.svg' },
    { cardKey: 'sparkles', label: 'Po de fada', assetPath: '/cards/fairy_garden/sparkles.svg' },
    { cardKey: 'crown', label: 'Coroa de flores', assetPath: '/cards/fairy_garden/crown.svg' },
  ],
  castle_party: [
    { cardKey: 'cake', label: 'Bolo de festa', assetPath: '/cards/castle_party/cake.svg' },
    { cardKey: 'balloon', label: 'Balao', assetPath: '/cards/castle_party/balloon.svg' },
    { cardKey: 'gift', label: 'Presente', assetPath: '/cards/castle_party/gift.svg' },
    { cardKey: 'confetti', label: 'Confete', assetPath: '/cards/castle_party/confetti.svg' },
    { cardKey: 'carousel', label: 'Carrossel', assetPath: '/cards/castle_party/carousel.svg' },
    { cardKey: 'lollipop', label: 'Pirulito', assetPath: '/cards/castle_party/lollipop.svg' },
    { cardKey: 'cupcake', label: 'Cupcake', assetPath: '/cards/castle_party/cupcake.svg' },
    { cardKey: 'candyjar', label: 'Pote de doces', assetPath: '/cards/castle_party/candyjar.svg' },
    { cardKey: 'hat', label: 'Chapeu de festa', assetPath: '/cards/castle_party/hat.svg' },
    { cardKey: 'pinwheel', label: 'Cata-vento', assetPath: '/cards/castle_party/pinwheel.svg' },
    { cardKey: 'drum', label: 'Tambor', assetPath: '/cards/castle_party/drum.svg' },
    { cardKey: 'trumpet', label: 'Trombeta', assetPath: '/cards/castle_party/trumpet.svg' },
    { cardKey: 'ribbon', label: 'Laco de festa', assetPath: '/cards/castle_party/ribbon.svg' },
    { cardKey: 'cottoncandy', label: 'Algodao doce', assetPath: '/cards/castle_party/cottoncandy.svg' },
    { cardKey: 'ticket', label: 'Ingresso dourado', assetPath: '/cards/castle_party/ticket.svg' },
    { cardKey: 'circus', label: 'Tenda de circo', assetPath: '/cards/castle_party/circus.svg' },
    { cardKey: 'juice', label: 'Suco brilhante', assetPath: '/cards/castle_party/juice.svg' },
    { cardKey: 'photo', label: 'Cabine de fotos', assetPath: '/cards/castle_party/photo.svg' },
  ],
};

const CARD_LOOKUP_BY_DECK = Object.fromEntries(
  DECK_THEMES.map((deckTheme) => [deckTheme, new Map(CARD_CATALOG[deckTheme].map((card) => [card.cardKey, card]))])
) as Record<DeckTheme, Map<string, CardDefinition>>;

export function getCardDefinition(deckTheme: DeckTheme, cardKey: string): CardDefinition | undefined {
  return CARD_LOOKUP_BY_DECK[deckTheme].get(cardKey);
}

export function isPairCount(value: unknown): value is PairCount {
  return typeof value === 'number' && PAIR_COUNTS.includes(value as PairCount);
}

export const pairCountSchema = z.custom<PairCount>(isPairCount, {
  message: 'Quantidade de pares invalida.',
});
export const deckThemeSchema = z.enum(DECK_THEMES);

export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    new RegExp(`^[A-Z0-9]{${ROOM_CODE_MIN_LENGTH},${ROOM_CODE_MAX_LENGTH}}$`),
    `Codigo da sala invalido. Use de ${ROOM_CODE_MIN_LENGTH} a ${ROOM_CODE_MAX_LENGTH} caracteres alfanumericos.`
  );

const optionalRoomCodeSchema = z.preprocess((value) => {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}, roomCodeSchema.optional());

export const playerNameSchema = z
  .string()
  .trim()
  .min(1, 'Nome obrigatorio.')
  .max(20, 'Nome deve ter no maximo 20 caracteres.');

export const playerIdSchema = z.string().trim().min(6).max(32);

export const createRoomSchema = z.object({
  playerName: playerNameSchema,
  pairCount: pairCountSchema,
  deckTheme: deckThemeSchema.optional(),
  playerId: playerIdSchema.optional(),
});
export type CreateRoomPayload = z.infer<typeof createRoomSchema>;

export const joinRoomSchema = z.object({
  playerName: playerNameSchema,
  roomCode: optionalRoomCodeSchema,
  pairCount: pairCountSchema.optional(),
  deckTheme: deckThemeSchema.optional(),
  playerId: playerIdSchema.optional(),
});
export type JoinRoomPayload = z.infer<typeof joinRoomSchema>;

export const kickPlayerSchema = z.object({
  targetPlayerId: playerIdSchema,
});
export type KickPlayerPayload = z.infer<typeof kickPlayerSchema>;

export const flipCardSchema = z.object({
  cardId: z.string().trim().min(1),
});
export type FlipCardPayload = z.infer<typeof flipCardSchema>;

export const pingStateSchema = z.object({
  roomCode: roomCodeSchema,
});
export type PingStatePayload = z.infer<typeof pingStateSchema>;

export const audioToggleSchema = z.object({
  enabled: z.boolean(),
});
export type AudioTogglePayload = z.infer<typeof audioToggleSchema>;

export type RoomStatus = 'lobby' | 'in_round' | 'round_end';

export interface PlayerStateView {
  id: string;
  name: string;
  connected: boolean;
  isHost: boolean;
  roundScore: number;
  sessionScore: number;
  seatIndex: number;
  waitingNextRound: boolean;
}

export interface CardStateView {
  id: string;
  isFaceUp: boolean;
  isMatched: boolean;
  cardKey?: string;
  matchedByPlayerId?: string;
  matchedByLabel?: string;
}

export interface RoomStateView {
  roomCode: string;
  status: RoomStatus;
  pairCount: PairCount;
  selectedDeckTheme: DeckTheme;
  roundNumber: number;
  players: PlayerStateView[];
  cards: CardStateView[];
  turnPlayerId: string | null;
  hostPlayerId: string | null;
}

export interface RankingEntry {
  playerId: string;
  playerName: string;
  points: number;
}

export type RoomErrorCode =
  | 'BAD_REQUEST'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'NAME_INVALID'
  | 'NOT_HOST'
  | 'NOT_ENOUGH_PLAYERS'
  | 'GAME_NOT_ACTIVE'
  | 'GAME_ALREADY_ACTIVE'
  | 'NOT_YOUR_TURN'
  | 'PLAYER_NOT_FOUND'
  | 'INTERNAL_ERROR';

export interface ErrorPayload {
  code: RoomErrorCode;
  message: string;
}

export type AckResponse<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: ErrorPayload };

export interface RoomJoinedPayload {
  roomCode: string;
  selfPlayerId: string;
  isHost: boolean;
}

export interface RoundEndedPayload {
  rankingRound: RankingEntry[];
  rankingSession: RankingEntry[];
  winnerIds: string[];
}

export interface SessionEndedPayload {
  rankingSessionFinal: RankingEntry[];
}

export interface ServerToClientEvents {
  'room:joined': (payload: RoomJoinedPayload) => void;
  'room:state': (payload: RoomStateView) => void;
  'room:error': (payload: ErrorPayload) => void;
  'player:kicked': (payload: { roomCode: string; reason: string }) => void;
  'turn:changed': (payload: { playerId: string }) => void;
  'card:revealed': (payload: { firstCardId: string; secondCardId?: string }) => void;
  'pair:matched': (payload: {
    playerId: string;
    pairKey: string;
    roundScore: number;
    sessionScore: number;
  }) => void;
  'pair:mismatched': (payload: { currentPlayerId: string; nextPlayerId: string }) => void;
  'round:ended': (payload: RoundEndedPayload) => void;
  'session:ended': (payload: SessionEndedPayload) => void;
  'host:changed': (payload: { newHostPlayerId: string }) => void;
  'player:reconnect-window': (payload: { playerId: string; expiresAt: number }) => void;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: CreateRoomPayload,
    ack?: (response: AckResponse<RoomJoinedPayload>) => void
  ) => void;
  'room:join': (
    payload: JoinRoomPayload,
    ack?: (response: AckResponse<RoomJoinedPayload>) => void
  ) => void;
  'room:leave': (payload: Record<string, never>, ack?: (response: AckResponse<null>) => void) => void;
  'room:kick': (payload: KickPlayerPayload, ack?: (response: AckResponse<null>) => void) => void;
  'round:start': (payload: Record<string, never>, ack?: (response: AckResponse<null>) => void) => void;
  'round:new': (payload: Record<string, never>, ack?: (response: AckResponse<null>) => void) => void;
  'session:end': (payload: Record<string, never>, ack?: (response: AckResponse<null>) => void) => void;
  'card:flip': (payload: FlipCardPayload, ack?: (response: AckResponse<null>) => void) => void;
  'audio:toggle': (payload: AudioTogglePayload) => void;
  'ping:state': (payload: PingStatePayload, ack?: (response: AckResponse<RoomStateView>) => void) => void;
}
