import { motion } from 'framer-motion';
import {
  DECK_THEME_META,
  getCardDefinition,
  type CardStateView,
  type PairCount,
  type RoomStateView,
} from '@memoria/shared/protocol';

interface GamePageProps {
  room: RoomStateView;
  selfPlayerId: string | null;
  audioEnabled: boolean;
  onToggleAudio: (enabled: boolean) => void;
  onLeaveRoom: () => void;
  onKickPlayer: (playerId: string) => void;
  onFlipCard: (cardId: string) => void;
}

const columnsByPairCount: Record<PairCount, number> = {
  5: 5,
  8: 4,
  12: 6,
  18: 6,
};

const FALLBACK_CARD_PATH = '/cards/fallback.svg';

export function GamePage({
  room,
  selfPlayerId,
  audioEnabled,
  onToggleAudio,
  onLeaveRoom,
  onKickPlayer,
  onFlipCard,
}: GamePageProps) {
  const selfPlayer = room.players.find((player) => player.id === selfPlayerId) ?? null;
  const isHost = selfPlayer?.isHost ?? false;
  const isYourTurn = room.turnPlayerId === selfPlayerId;
  const canPlayCards = room.status === 'in_round' && isYourTurn && !selfPlayer?.waitingNextRound;
  const columns = columnsByPairCount[room.pairCount];
  const matchedPairs = room.cards.filter((card) => card.isMatched).length / 2;
  const deckMeta = DECK_THEME_META[room.selectedDeckTheme];

  return (
    <main className="game-layout">
      <section className="game-topbar">
        <div>
          <h2>
            Sala {room.roomCode} | Rodada {room.roundNumber}
          </h2>
          <p>
            Baralho: <strong>{deckMeta.title}</strong>
          </p>
          <p>
            Pares encontrados: {matchedPairs} / {room.pairCount}
          </p>
          {room.status === 'in_round' && (
            <p className={isYourTurn ? 'turn-label active' : 'turn-label'}>
              {isYourTurn ? 'Sua vez de jogar!' : 'Aguarde sua vez'}
            </p>
          )}
          {selfPlayer?.waitingNextRound && <p className="waiting-tag">Voce entrou no meio da rodada e jogara a proxima.</p>}
        </div>

        <div className="topbar-actions">
          <button type="button" className="secondary-button" onClick={() => onToggleAudio(!audioEnabled)}>
            {audioEnabled ? 'Som: ligado' : 'Som: desligado'}
          </button>
          <button type="button" className="secondary-button" onClick={onLeaveRoom}>
            Sair
          </button>
        </div>
      </section>

      <section className="scoreboard-grid">
        {room.players.map((player) => {
          const isCurrentTurn = room.turnPlayerId === player.id;
          return (
            <article key={player.id} className={isCurrentTurn ? 'score-card active-turn' : 'score-card'}>
              <div>
                <h3>
                  {player.name} {player.isHost ? '👑' : ''}
                </h3>
                <p>Rodada: {player.roundScore}</p>
                <p>Sessao: {player.sessionScore}</p>
              </div>
              {isHost && player.id !== selfPlayerId && (
                <button type="button" className="text-danger-button" onClick={() => onKickPlayer(player.id)}>
                  Expulsar
                </button>
              )}
            </article>
          );
        })}
      </section>

      <section className="board-wrapper">
        <div
          className="board-grid"
          data-pair-count={room.pairCount}
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(72px, 1fr))` }}
        >
          {room.cards.map((card) => (
            <MemoryCard
              key={card.id}
              card={card}
              deckTheme={room.selectedDeckTheme}
              disabled={!canPlayCards || card.isFaceUp || card.isMatched}
              onFlip={() => onFlipCard(card.id)}
            />
          ))}
        </div>
      </section>
    </main>
  );
}

interface MemoryCardProps {
  card: CardStateView;
  deckTheme: RoomStateView['selectedDeckTheme'];
  disabled: boolean;
  onFlip: () => void;
}

function MemoryCard({ card, deckTheme, disabled, onFlip }: MemoryCardProps) {
  const visible = card.isFaceUp || card.isMatched;
  const cardDefinition = card.cardKey ? getCardDefinition(deckTheme, card.cardKey) : undefined;
  const label = cardDefinition?.label ?? 'Carta surpresa';
  const assetPath = cardDefinition?.assetPath ?? FALLBACK_CARD_PATH;
  const ownerLabel = card.matchedByLabel?.trim() || 'Par encontrado';
  const ariaLabel = card.isMatched
    ? `${label}. Par encontrado por ${ownerLabel}.`
    : visible
      ? label
      : 'Carta virada para baixo';

  return (
    <motion.button
      type="button"
      className={card.isMatched ? 'memory-card matched' : 'memory-card'}
      disabled={disabled}
      onClick={onFlip}
      whileTap={disabled ? undefined : { scale: 0.95 }}
      animate={{
        rotateY: visible ? 180 : 0,
      }}
      transition={{ duration: 0.35, ease: 'easeInOut' }}
      aria-label={ariaLabel}
    >
      <span className="card-face card-back">
        <span className="sr-only">Carta virada para baixo</span>
      </span>
      <span className="card-face card-front">
        <img
          className="card-illustration"
          src={assetPath}
          alt=""
          loading="lazy"
          onError={(event) => {
            const image = event.currentTarget;
            if (image.src.endsWith(FALLBACK_CARD_PATH)) {
              return;
            }
            image.src = FALLBACK_CARD_PATH;
          }}
        />
        {card.isMatched && <span className="matched-owner-chip">{ownerLabel}</span>}
      </span>
    </motion.button>
  );
}
