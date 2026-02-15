import { useMemo, useState } from 'react';
import {
  DECK_THEME_META,
  DECK_THEMES,
  PAIR_COUNTS,
  ROOM_CODE_MAX_LENGTH,
  type DeckTheme,
  type PairCount,
} from '@memoria/shared/protocol';

interface HomePageProps {
  busy: boolean;
  defaultName: string;
  onJoin: (input: { playerName: string; roomCode?: string; pairCount: PairCount; deckTheme: DeckTheme }) => void;
}

export function HomePage({ busy, defaultName, onJoin }: HomePageProps) {
  const [playerName, setPlayerName] = useState(defaultName);
  const [pairCount, setPairCount] = useState<PairCount>(8);
  const [deckTheme, setDeckTheme] = useState<DeckTheme>('enchanted');
  const [roomCode, setRoomCode] = useState('');

  const joinDisabled = useMemo(() => busy || playerName.trim().length === 0, [busy, playerName]);

  const handleJoin = () => {
    const normalizedRoomCode = roomCode.trim().toUpperCase();
    onJoin({
      playerName: playerName.trim(),
      roomCode: normalizedRoomCode.length > 0 ? normalizedRoomCode : undefined,
      pairCount,
      deckTheme,
    });
  };

  return (
    <main className="home-layout">
      <section className="home-card">
        <label className="field-label" htmlFor="player-name">
          Nome do jogador
        </label>
        <input
          id="player-name"
          maxLength={20}
          placeholder="Ex.: Laura"
          value={playerName}
          onChange={(event) => setPlayerName(event.target.value)}
        />

        <p className="field-caption">Quantidade de pares de cartas</p>
        <div className="pair-options">
          {PAIR_COUNTS.map((count) => (
            <button
              key={count}
              type="button"
              className={pairCount === count ? 'pair-button selected' : 'pair-button'}
              onClick={() => setPairCount(count)}
            >
              {count} pares
            </button>
          ))}
        </div>

        <p className="field-caption">Tema das cartas</p>
        <div className="pair-options">
          {DECK_THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              className={deckTheme === theme ? 'pair-button selected' : 'pair-button'}
              onClick={() => setDeckTheme(theme)}
            >
              {DECK_THEME_META[theme].title}
            </button>
          ))}
        </div>

        <label className="field-label" htmlFor="room-code">
          Codigo da sala (opcional)
        </label>
        <input
          id="room-code"
          maxLength={ROOM_CODE_MAX_LENGTH}
          placeholder="Ex: ABC12"
          value={roomCode}
          onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
        />

        <button type="button" className="primary-button" disabled={joinDisabled} onClick={handleJoin}>
          Entrar na Sala
        </button>
      </section>
    </main>
  );
}
