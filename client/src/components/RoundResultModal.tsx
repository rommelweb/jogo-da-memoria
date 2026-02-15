import { useEffect, useId, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import type { RoomStateView, RoundEndedPayload } from '@memoria/shared/protocol';
import {
  buildRoundPointsMap,
  getPodium,
  getWinnerNames,
} from './result-modal-utils';

interface RoundResultModalProps {
  open: boolean;
  result: RoundEndedPayload | null;
  room: RoomStateView;
  selfPlayerId: string | null;
  onStartNextRound: () => void;
  onEndSession: () => void;
}

export function RoundResultModal({
  open,
  result,
  room,
  selfPlayerId,
  onStartNextRound,
  onEndSession,
}: RoundResultModalProps) {
  const selfPlayer = room.players.find((player) => player.id === selfPlayerId) ?? null;
  const isHost = selfPlayer?.isHost ?? false;
  const titleId = useId();
  const descriptionId = useId();
  const primaryActionRef = useRef<HTMLButtonElement>(null);

  const rankingRound = result?.rankingRound ?? [];
  const rankingSession = result?.rankingSession ?? [];
  const winnerNames = useMemo(
    () => getWinnerNames(rankingRound, result?.winnerIds ?? []),
    [rankingRound, result?.winnerIds]
  );
  const podium = useMemo(() => getPodium(rankingRound), [rankingRound]);
  const roundPointsByPlayerId = useMemo(() => buildRoundPointsMap(rankingRound), [rankingRound]);

  const winnerText =
    winnerNames.length > 1
      ? `Empate entre: ${winnerNames.join(', ')}`
      : `Vencedor: ${winnerNames[0] ?? 'Sem vencedor'}`;

  useEffect(() => {
    if (!open || !isHost) {
      return;
    }
    primaryActionRef.current?.focus();
  }, [open, isHost]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      confetti({
        particleCount: 20,
        spread: 45,
        startVelocity: 18,
        origin: { y: 0.72 },
      });
      return;
    }

    const endAt = Date.now() + 1600;
    const timer = setInterval(() => {
      confetti({
        particleCount: 32,
        spread: 66,
        startVelocity: 24,
        ticks: 170,
        origin: { y: 0.72 },
      });
      if (Date.now() >= endAt) {
        clearInterval(timer);
      }
    }, 240);

    return () => clearInterval(timer);
  }, [open]);

  return (
    <AnimatePresence>
      {open && result && (
        <motion.div
          className="result-modal-overlay result-modal-overlay-round"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.section
            className="result-modal-shell result-modal-shell-round"
            initial={{ y: 24, scale: 0.95, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 12, scale: 0.98, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 22, mass: 0.9 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
          >
            <motion.div className="result-modal-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <motion.header
                className="result-modal-header"
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.04, duration: 0.2 }}
              >
                <span className="result-context-badge">Rodada</span>
                <h2 id={titleId} className="result-modal-title">
                  Fim da Rodada
                </h2>
                <p id={descriptionId} className="result-modal-subtitle">
                  Rodada {room.roundNumber} concluida
                </p>
              </motion.header>

              <motion.section
                className="result-champion-card"
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.08, duration: 0.2 }}
                aria-label="Resumo do vencedor da rodada"
              >
                <p className="result-champion-label">Resumo do resultado</p>
                <p className="result-champion-name">{winnerText}</p>
              </motion.section>

              <motion.section
                className="result-main-grid"
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.12, duration: 0.22 }}
              >
                <article className="result-panel result-podium-panel">
                  <h3 className="result-panel-title">Podio da rodada</h3>
                  <div className="result-podium-grid">
                    {podium.map((item) => (
                      <div key={item.entry.playerId} className={`result-podium-slot place-${item.place}`} title={item.entry.playerName}>
                        <span className="result-podium-place">{item.place}º</span>
                        <strong className="result-podium-name">{item.entry.playerName}</strong>
                        <span className="result-podium-points">{item.entry.points} pts</span>
                      </div>
                    ))}
                  </div>
                </article>

                <article className="result-panel">
                  <h3 className="result-panel-title">Placar da sessao</h3>
                  <ol className="result-ranking-list">
                    {rankingSession.map((entry) => {
                      const delta = roundPointsByPlayerId[entry.playerId] ?? 0;
                      return (
                        <li key={`session-${entry.playerId}`} className="result-ranking-item">
                          <span className="result-ranking-name">{entry.playerName}</span>
                          <span className="result-ranking-meta">(+{delta} nesta rodada)</span>
                          <strong className="result-ranking-points">{entry.points} pts</strong>
                        </li>
                      );
                    })}
                  </ol>
                </article>
              </motion.section>
            </motion.div>

            <footer className="result-modal-footer">
              {isHost ? (
                <div className="result-modal-actions">
                  <button
                    ref={primaryActionRef}
                    type="button"
                    className="primary-button result-cta result-cta-primary"
                    onClick={onStartNextRound}
                  >
                    Nova Rodada
                  </button>
                  <button type="button" className="danger-button result-cta result-cta-danger" onClick={onEndSession}>
                    Encerrar Sessao
                  </button>
                </div>
              ) : (
                <p className="host-only-note">Aguardando o anfitriao iniciar a proxima rodada.</p>
              )}
            </footer>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
