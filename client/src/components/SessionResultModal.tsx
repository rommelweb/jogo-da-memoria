import { useEffect, useId, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { SessionEndedPayload } from '@memoria/shared/protocol';
import { getPlayerPoints, getPlayerPosition, getPodium, getTopScoreWinnerNames } from './result-modal-utils';

interface SessionResultModalProps {
  open: boolean;
  result: SessionEndedPayload | null;
  totalRounds: number;
  selfPlayerId: string | null;
  onClose: () => void;
}

export function SessionResultModal({ open, result, totalRounds, selfPlayerId, onClose }: SessionResultModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const rankingSession = result?.rankingSessionFinal ?? [];
  const winnerNames = useMemo(() => getTopScoreWinnerNames(rankingSession), [rankingSession]);
  const podium = useMemo(() => getPodium(rankingSession), [rankingSession]);

  const selfPosition = getPlayerPosition(rankingSession, selfPlayerId);
  const selfPoints = getPlayerPoints(rankingSession, selfPlayerId);

  const winnerText =
    winnerNames.length > 1 ? `Empate final entre: ${winnerNames.join(', ')}` : `Campeao final: ${winnerNames[0] ?? 'Sem vencedor'}`;

  useEffect(() => {
    if (!open) {
      return;
    }
    closeButtonRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, open]);

  return (
    <AnimatePresence>
      {open && result && (
        <motion.div
          className="result-modal-overlay result-modal-overlay-session"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.section
            className="result-modal-shell result-modal-shell-session"
            initial={{ y: 22, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 12, scale: 0.98, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 210, damping: 21, mass: 0.95 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
          >
            <motion.div className="result-modal-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <motion.header
                className="result-modal-header"
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.04, duration: 0.2 }}
              >
                <span className="result-context-badge">Sessao</span>
                <h2 id={titleId} className="result-modal-title">
                  Sessao Encerrada
                </h2>
                <p id={descriptionId} className="result-modal-subtitle">
                  Resultado final da partida
                </p>
              </motion.header>

              <motion.section
                className="result-champion-card"
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.08, duration: 0.2 }}
                aria-label="Resumo do campeao final"
              >
                <p className="result-champion-label">Resumo final</p>
                <p className="result-champion-name">{winnerText}</p>
              </motion.section>

              <motion.section
                className="result-metrics-grid"
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.12, duration: 0.2 }}
                aria-label="Metricas finais"
              >
                <article className="result-metric-card">
                  <span className="result-metric-label">Total de rodadas</span>
                  <strong className="result-metric-value">{totalRounds}</strong>
                </article>
                <article className="result-metric-card">
                  <span className="result-metric-label">Sua posicao final</span>
                  <strong className="result-metric-value">{selfPosition ? `${selfPosition}º` : '--'}</strong>
                </article>
                <article className="result-metric-card">
                  <span className="result-metric-label">Sua pontuacao final</span>
                  <strong className="result-metric-value">{selfPoints ?? 0}</strong>
                </article>
              </motion.section>

              <motion.section
                className="result-main-grid"
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.16, duration: 0.22 }}
              >
                <article className="result-panel result-podium-panel">
                  <h3 className="result-panel-title">Podio final</h3>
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

                <article className="result-panel result-panel-wide">
                  <h3 className="result-panel-title">Ranking final da sessao</h3>
                  <ol className="result-ranking-list">
                    {rankingSession.map((entry) => (
                      <li key={`final-${entry.playerId}`} className="result-ranking-item">
                        <span className="result-ranking-name">{entry.playerName}</span>
                        <strong className="result-ranking-points">{entry.points} pts</strong>
                      </li>
                    ))}
                  </ol>
                </article>
              </motion.section>
            </motion.div>

            <footer className="result-modal-footer">
              <div className="result-modal-actions">
                <button
                  ref={closeButtonRef}
                  type="button"
                  className="primary-button result-cta result-cta-primary"
                  onClick={onClose}
                >
                  Fechar
                </button>
              </div>
            </footer>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
