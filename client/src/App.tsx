import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AckResponse,
  ClientToServerEvents,
  DeckTheme,
  PairCount,
  RoomJoinedPayload,
  RoomStateView,
  RoundEndedPayload,
  ServerToClientEvents,
  SessionEndedPayload,
} from '@memoria/shared/protocol';
import { io, type Socket } from 'socket.io-client';
import { GameSfx } from './audio/sfx';
import { RoundResultModal } from './components/RoundResultModal';
import { SessionResultModal } from './components/SessionResultModal';
import { GamePage } from './pages/Game';
import { HomePage } from './pages/Home';
import { LobbyPage } from './pages/Lobby';

type SocketClient = Socket<ServerToClientEvents, ClientToServerEvents>;

interface IdentityMemory {
  roomCode: string;
  playerName: string;
  playerId: string;
}

interface FormInput {
  playerName: string;
  roomCode?: string;
  pairCount: PairCount;
  deckTheme: DeckTheme;
}

export function App() {
  const socketUrl = useMemo(() => {
    const configuredUrl = import.meta.env.VITE_SOCKET_URL as string | undefined;
    if (configuredUrl) {
      return configuredUrl;
    }
    return window.location.port === '5173' ? 'http://localhost:3000' : window.location.origin;
  }, []);

  const socket = useMemo<SocketClient>(
    () =>
      io(socketUrl, {
        transports: ['websocket', 'polling'],
      }) as SocketClient,
    [socketUrl]
  );

  const sfxRef = useRef(new GameSfx());
  const identityRef = useRef<IdentityMemory | null>(null);
  const pendingPlayerNameRef = useRef('');
  const selfPlayerIdRef = useRef<string | null>(null);
  const previousStatusRef = useRef<RoomStateView['status'] | null>(null);
  const previousTurnRef = useRef<string | null>(null);
  const roomRef = useRef<RoomStateView | null>(null);

  const [room, setRoom] = useState<RoomStateView | null>(null);
  const [selfPlayerId, setSelfPlayerId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [roundResult, setRoundResult] = useState<RoundEndedPayload | null>(null);
  const [sessionResult, setSessionResult] = useState<SessionEndedPayload | null>(null);
  const [sessionRoundCount, setSessionRoundCount] = useState(0);
  const [sessionSelfPlayerId, setSessionSelfPlayerId] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);

  useEffect(() => {
    selfPlayerIdRef.current = selfPlayerId;
  }, [selfPlayerId]);

  useEffect(() => {
    const sfx = sfxRef.current;
    sfx.preload();
    return () => {
      sfx.dispose();
    };
  }, []);

  useEffect(() => {
    sfxRef.current.setEnabled(audioEnabled);
  }, [audioEnabled]);

  useEffect(() => {
    const sfx = sfxRef.current;

    const onConnect = () => {
      setConnectionStatus('connected');
    };

    const onDisconnect = () => {
      setConnectionStatus('disconnected');
    };

    const onReconnect = () => {
      setConnectionStatus('connected');
      const identity = identityRef.current;
      if (!identity) {
        return;
      }
      pendingPlayerNameRef.current = identity.playerName;
      socket.emit(
        'room:join',
        {
          playerName: identity.playerName,
          roomCode: identity.roomCode,
          playerId: identity.playerId,
        },
        (response) => {
          if (!response.ok) {
            setErrorMessage(response.error.message);
            identityRef.current = null;
            setRoom(null);
            setSelfPlayerId(null);
          }
        }
      );
    };

    const onRoomJoined = (payload: { roomCode: string; selfPlayerId: string; isHost: boolean }) => {
      setBusy(false);
      setErrorMessage(null);
      setSessionResult(null);
      setSessionRoundCount(0);
      setSessionSelfPlayerId(null);
      setSelfPlayerId(payload.selfPlayerId);
      const playerName = pendingPlayerNameRef.current || identityRef.current?.playerName || 'Jogador';
      identityRef.current = {
        roomCode: payload.roomCode,
        playerName,
        playerId: payload.selfPlayerId,
      };
    };

    const onRoomState = (state: RoomStateView) => {
      roomRef.current = state;
      setRoom(state);
      if (previousStatusRef.current !== 'in_round' && state.status === 'in_round') {
        sfx.playStartRound();
        setRoundResult(null);
      }
      const previousTurn = previousTurnRef.current;
      if (state.turnPlayerId && previousTurn !== state.turnPlayerId && state.turnPlayerId === selfPlayerIdRef.current) {
        sfx.playTurnAlert();
      }
      previousStatusRef.current = state.status;
      previousTurnRef.current = state.turnPlayerId;
    };

    const onRoomError = (payload: { message: string }) => {
      setBusy(false);
      setErrorMessage(payload.message);
    };

    const onPlayerKicked = (payload: { reason: string }) => {
      setErrorMessage(payload.reason);
      setRoom(null);
      roomRef.current = null;
      setRoundResult(null);
      setSelfPlayerId(null);
      identityRef.current = null;
    };

    const onCardRevealed = () => {
      sfx.playFlip();
    };

    const onPairMatched = () => {
      sfx.playMatch();
    };

    const onPairMismatched = () => {
      sfx.playMismatch();
    };

    const onRoundEnded = (payload: RoundEndedPayload) => {
      setRoundResult(payload);
      sfx.playRoundWin();
    };

    const onSessionEnded = (payload: SessionEndedPayload) => {
      setSessionRoundCount(roomRef.current?.roundNumber ?? 0);
      setSessionSelfPlayerId(selfPlayerIdRef.current);
      setSessionResult(payload);
      setRoom(null);
      roomRef.current = null;
      setRoundResult(null);
      setSelfPlayerId(null);
      identityRef.current = null;
    };

    const onHostChanged = () => {
      setToastMessage('Anfitriao alterado automaticamente.');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect', onReconnect);
    socket.on('room:joined', onRoomJoined);
    socket.on('room:state', onRoomState);
    socket.on('room:error', onRoomError);
    socket.on('player:kicked', onPlayerKicked);
    socket.on('card:revealed', onCardRevealed);
    socket.on('pair:matched', onPairMatched);
    socket.on('pair:mismatched', onPairMismatched);
    socket.on('round:ended', onRoundEnded);
    socket.on('session:ended', onSessionEnded);
    socket.on('host:changed', onHostChanged);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect', onReconnect);
      socket.off('room:joined', onRoomJoined);
      socket.off('room:state', onRoomState);
      socket.off('room:error', onRoomError);
      socket.off('player:kicked', onPlayerKicked);
      socket.off('card:revealed', onCardRevealed);
      socket.off('pair:matched', onPairMatched);
      socket.off('pair:mismatched', onPairMismatched);
      socket.off('round:ended', onRoundEnded);
      socket.off('session:ended', onSessionEnded);
      socket.off('host:changed', onHostChanged);
      socket.disconnect();
    };
  }, [socket]);

  useEffect(() => {
    if (!toastMessage) {
      return;
    }
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 3500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const joinRoom = ({ playerName, roomCode, pairCount, deckTheme }: FormInput) => {
    setBusy(true);
    setErrorMessage(null);
    pendingPlayerNameRef.current = playerName;
    socket.emit(
      'room:join',
      {
        playerName,
        roomCode,
        pairCount,
        deckTheme,
      },
      (response: AckResponse<RoomJoinedPayload>) => {
        setBusy(false);
        if (!response.ok) {
          setErrorMessage(response.error.message);
        }
      }
    );
  };

  const leaveRoom = () => {
    socket.emit('room:leave', {}, () => {
      setRoom(null);
      roomRef.current = null;
      setRoundResult(null);
      setSelfPlayerId(null);
      identityRef.current = null;
    });
  };

  const kickPlayer = (targetPlayerId: string) => {
    socket.emit('room:kick', { targetPlayerId }, (response: AckResponse<null>) => {
      if (!response.ok) {
        setErrorMessage(response.error.message);
      }
    });
  };

  const startRound = () => {
    socket.emit('round:start', {}, (response: AckResponse<null>) => {
      if (!response.ok) {
        setErrorMessage(response.error.message);
      }
    });
  };

  const startNewRound = () => {
    socket.emit('round:new', {}, (response: AckResponse<null>) => {
      if (!response.ok) {
        setErrorMessage(response.error.message);
      }
    });
  };

  const endSession = () => {
    socket.emit('session:end', {}, (response: AckResponse<null>) => {
      if (!response.ok) {
        setErrorMessage(response.error.message);
      }
    });
  };

  const flipCard = (cardId: string) => {
    socket.emit('card:flip', { cardId }, (response: AckResponse<null>) => {
      if (!response.ok) {
        setErrorMessage(response.error.message);
      }
    });
  };

  const toggleAudio = (enabled: boolean) => {
    setAudioEnabled(enabled);
    sfxRef.current.setEnabled(enabled);
    socket.emit('audio:toggle', { enabled });
  };

  const closeSessionModal = () => {
    setSessionResult(null);
    setSessionRoundCount(0);
    setSessionSelfPlayerId(null);
  };

  return (
    <div className="app-shell">
      <div className="ambient-glow ambient-glow-left" />
      <div className="ambient-glow ambient-glow-right" />
      <header className={room ? 'top-status top-status-game' : 'top-status top-status-home'}>
        <div className="brand-title">Memoria Magica</div>
        <div className={`connection-pill ${connectionStatus}`}>{connectionStatus}</div>
      </header>

      {errorMessage && <div className="message-banner error">{errorMessage}</div>}
      {toastMessage && <div className="message-banner toast">{toastMessage}</div>}

      {!room && (
        <HomePage
          busy={busy}
          onJoin={joinRoom}
          defaultName={pendingPlayerNameRef.current}
        />
      )}

      {room?.status === 'lobby' && (
        <LobbyPage room={room} selfPlayerId={selfPlayerId} onKick={kickPlayer} onLeave={leaveRoom} onStartRound={startRound} />
      )}

      {room && room.status !== 'lobby' && (
        <>
          <GamePage
            room={room}
            selfPlayerId={selfPlayerId}
            onFlipCard={flipCard}
            onLeaveRoom={leaveRoom}
            onKickPlayer={kickPlayer}
            onToggleAudio={toggleAudio}
            audioEnabled={audioEnabled}
          />
          <RoundResultModal
            open={room.status === 'round_end' && Boolean(roundResult)}
            result={roundResult}
            room={room}
            selfPlayerId={selfPlayerId}
            onStartNextRound={startNewRound}
            onEndSession={endSession}
          />
        </>
      )}

      <SessionResultModal
        open={Boolean(sessionResult)}
        result={sessionResult}
        totalRounds={sessionRoundCount}
        selfPlayerId={sessionSelfPlayerId}
        onClose={closeSessionModal}
      />
    </div>
  );
}
