import type { RoomStateView } from '@memoria/shared/protocol';

interface LobbyPageProps {
  room: RoomStateView;
  selfPlayerId: string | null;
  onStartRound: () => void;
  onLeave: () => void;
  onKick: (targetPlayerId: string) => void;
}

export function LobbyPage({ room, selfPlayerId, onStartRound, onLeave, onKick }: LobbyPageProps) {
  const selfPlayer = room.players.find((player) => player.id === selfPlayerId) ?? null;
  const isHost = selfPlayer?.isHost ?? false;
  const connectedPlayers = room.players.filter((player) => player.connected);
  const canStart = isHost && connectedPlayers.length >= 2;

  return (
    <main className="lobby-layout">
      <section className="lobby-header-card">
        <h2>Sala {room.roomCode}</h2>
        <p>Compartilhe este codigo com seus amigos para entrarem no jogo.</p>
        <div className="lobby-actions">
          <button type="button" className="primary-button" disabled={!canStart} onClick={onStartRound}>
            Iniciar Jogo
          </button>
          <button type="button" className="secondary-button" onClick={onLeave}>
            Sair da Sala
          </button>
        </div>
        {!isHost && <small>Aguardando o anfitriao iniciar a rodada.</small>}
      </section>

      <section className="players-grid">
        {room.players.map((player) => (
          <article key={player.id} className={player.connected ? 'player-card' : 'player-card disconnected'}>
            <div className="player-card-top">
              <div>
                <h3>
                  {player.name} {player.isHost ? '👑' : ''}
                </h3>
                <p>Rodada: {player.roundScore} ponto(s)</p>
                <p>Sessao: {player.sessionScore} ponto(s)</p>
              </div>
              <span className={`presence-dot ${player.connected ? 'online' : 'offline'}`}>
                {player.connected ? 'Online' : 'Offline'}
              </span>
            </div>
            {player.waitingNextRound && <p className="waiting-tag">Entrou agora e aguardara a proxima rodada.</p>}
            {isHost && player.id !== selfPlayerId && (
              <button type="button" className="danger-button" onClick={() => onKick(player.id)}>
                Expulsar
              </button>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}
