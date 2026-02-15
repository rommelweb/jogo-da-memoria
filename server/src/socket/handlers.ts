import { ZodError } from 'zod';
import { MISMATCH_HIDE_DELAY_MS, type AckResponse, type RoomErrorCode } from '@memoria/shared/protocol';
import type { Server, Socket } from 'socket.io';
import { RoomError, RoomManager, type MembershipChangeResult } from '../game/room-manager.js';
import {
  audioToggleSchema,
  createRoomSchema,
  flipCardSchema,
  joinRoomSchema,
  kickPlayerSchema,
  pingStateSchema,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from './events.js';

type TypedServer = Server<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;
type AckFn<T> = ((response: AckResponse<T>) => void) | undefined;

function toErrorPayload(error: unknown): { code: RoomErrorCode; message: string } {
  if (error instanceof RoomError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof ZodError) {
    return {
      code: 'BAD_REQUEST',
      message: error.issues[0]?.message ?? 'Dados invalidos.',
    };
  }
  return {
    code: 'INTERNAL_ERROR',
    message: 'Erro interno do servidor.',
  };
}

function ackOk<T>(ack: AckFn<T>, data: T): void {
  if (typeof ack === 'function') {
    ack({ ok: true, data });
  }
}

function ackError<T>(ack: AckFn<T>, error: { code: RoomErrorCode; message: string }): void {
  if (typeof ack === 'function') {
    ack({
      ok: false,
      error,
    });
  }
}

function emitRoomState(io: TypedServer, roomManager: RoomManager, roomCode: string): void {
  const roomState = roomManager.getRoomView(roomCode);
  if (!roomState) {
    return;
  }
  io.to(roomCode).emit('room:state', roomState);
}

function emitMutation(io: TypedServer, roomManager: RoomManager, mutation: MembershipChangeResult | null): void {
  if (!mutation || mutation.roomDeleted) {
    return;
  }
  if (mutation.hostChangedTo) {
    io.to(mutation.roomCode).emit('host:changed', { newHostPlayerId: mutation.hostChangedTo });
  }
  if (typeof mutation.turnChangedTo === 'string') {
    io.to(mutation.roomCode).emit('turn:changed', { playerId: mutation.turnChangedTo });
  }
  emitRoomState(io, roomManager, mutation.roomCode);
}

function reconnectTimerKey(roomCode: string, playerId: string): string {
  return `${roomCode}:${playerId}`;
}

export function registerSocketHandlers(io: TypedServer, roomManager: RoomManager): void {
  const reconnectTimers = new Map<string, NodeJS.Timeout>();
  const mismatchTimers = new Map<string, NodeJS.Timeout>();

  const clearReconnectTimer = (roomCode: string, playerId: string): void => {
    const key = reconnectTimerKey(roomCode, playerId);
    const timer = reconnectTimers.get(key);
    if (!timer) {
      return;
    }
    clearTimeout(timer);
    reconnectTimers.delete(key);
  };

  const clearReconnectTimersForRoom = (roomCode: string): void => {
    const prefix = `${roomCode}:`;
    [...reconnectTimers.keys()]
      .filter((key) => key.startsWith(prefix))
      .forEach((key) => {
        const timer = reconnectTimers.get(key);
        if (timer) {
          clearTimeout(timer);
        }
        reconnectTimers.delete(key);
      });
  };

  const clearMismatchTimer = (roomCode: string): void => {
    const timer = mismatchTimers.get(roomCode);
    if (!timer) {
      return;
    }
    clearTimeout(timer);
    mismatchTimers.delete(roomCode);
  };

  const scheduleReconnectExpiry = (roomCode: string, playerId: string, expiresAt: number): void => {
    clearReconnectTimer(roomCode, playerId);
    const delay = Math.max(0, expiresAt - Date.now());
    const timer = setTimeout(() => {
      reconnectTimers.delete(reconnectTimerKey(roomCode, playerId));
      const mutation = roomManager.expireDisconnectedPlayer(roomCode, playerId);
      if (!mutation) {
        return;
      }
      if (mutation.roomDeleted) {
        clearMismatchTimer(roomCode);
        clearReconnectTimersForRoom(roomCode);
        return;
      }
      emitMutation(io, roomManager, mutation);
    }, delay);
    reconnectTimers.set(reconnectTimerKey(roomCode, playerId), timer);
  };

  const leaveCurrentRoomIfAny = (socket: TypedSocket): void => {
    const roomCode = roomManager.getRoomCodeBySocket(socket.id);
    if (!roomCode) {
      return;
    }
    clearMismatchTimer(roomCode);
    const mutation = roomManager.leaveRoom(socket.id);
    socket.leave(roomCode);
    if (!mutation) {
      return;
    }
    if (mutation.roomDeleted) {
      clearReconnectTimersForRoom(roomCode);
      return;
    }
    emitMutation(io, roomManager, mutation);
  };

  const handleActionError = <T>(socket: TypedSocket, ack: AckFn<T>, error: unknown): void => {
    const payload = toErrorPayload(error);
    ackError(ack, payload);
    socket.emit('room:error', payload);
  };

  io.on('connection', (socket) => {
    socket.on('room:create', (rawPayload, ack) => {
      try {
        const payload = createRoomSchema.parse(rawPayload);
        leaveCurrentRoomIfAny(socket);
        const joined = roomManager.createRoom({
          socketId: socket.id,
          playerName: payload.playerName,
          pairCount: payload.pairCount,
          deckTheme: payload.deckTheme,
          playerId: payload.playerId,
        });
        clearReconnectTimer(joined.roomCode, joined.playerId);
        socket.join(joined.roomCode);

        const joinedPayload = {
          roomCode: joined.roomCode,
          selfPlayerId: joined.playerId,
          isHost: joined.isHost,
        };
        socket.emit('room:joined', joinedPayload);
        emitRoomState(io, roomManager, joined.roomCode);
        ackOk(ack, joinedPayload);
      } catch (error) {
        handleActionError(socket, ack, error);
      }
    });

    socket.on('room:join', (rawPayload, ack) => {
      try {
        const payload = joinRoomSchema.parse(rawPayload);
        leaveCurrentRoomIfAny(socket);

        const joined = roomManager.enterRoom({
          socketId: socket.id,
          playerName: payload.playerName,
          roomCode: payload.roomCode,
          pairCount: payload.pairCount,
          deckTheme: payload.deckTheme,
          playerId: payload.playerId,
        });
        clearReconnectTimer(joined.roomCode, joined.playerId);
        socket.join(joined.roomCode);

        const joinedPayload = {
          roomCode: joined.roomCode,
          selfPlayerId: joined.playerId,
          isHost: joined.isHost,
        };
        socket.emit('room:joined', joinedPayload);
        emitRoomState(io, roomManager, joined.roomCode);
        ackOk(ack, joinedPayload);
      } catch (error) {
        handleActionError(socket, ack, error);
      }
    });

    socket.on('room:leave', (_payload, ack) => {
      try {
        const roomCode = roomManager.getRoomCodeBySocket(socket.id);
        if (roomCode) {
          clearMismatchTimer(roomCode);
        }
        const mutation = roomManager.leaveRoom(socket.id);
        if (roomCode) {
          socket.leave(roomCode);
        }
        if (mutation) {
          if (mutation.roomDeleted) {
            clearReconnectTimersForRoom(mutation.roomCode);
          } else {
            emitMutation(io, roomManager, mutation);
          }
        }
        ackOk(ack, null);
      } catch (error) {
        handleActionError(socket, ack, error);
      }
    });

    socket.on('room:kick', (rawPayload, ack) => {
      try {
        const payload = kickPlayerSchema.parse(rawPayload);
        const result = roomManager.kickPlayer(socket.id, payload.targetPlayerId);
        if (!result) {
          ackOk(ack, null);
          return;
        }

        clearReconnectTimer(result.roomCode, payload.targetPlayerId);
        if (result.targetSocketId) {
          io.to(result.targetSocketId).emit('player:kicked', {
            roomCode: result.roomCode,
            reason: 'Voce foi expulso da sala.',
          });
          const targetSocket = io.sockets.sockets.get(result.targetSocketId);
          targetSocket?.leave(result.roomCode);
        }
        if (result.roomDeleted) {
          clearReconnectTimersForRoom(result.roomCode);
          clearMismatchTimer(result.roomCode);
        } else {
          emitMutation(io, roomManager, result);
        }
        ackOk(ack, null);
      } catch (error) {
        handleActionError(socket, ack, error);
      }
    });

    socket.on('round:start', (_payload, ack) => {
      try {
        const result = roomManager.startRound(socket.id);
        clearMismatchTimer(result.roomCode);
        emitMutation(io, roomManager, result);
        ackOk(ack, null);
      } catch (error) {
        handleActionError(socket, ack, error);
      }
    });

    socket.on('round:new', (_payload, ack) => {
      try {
        const result = roomManager.startNewRound(socket.id);
        clearMismatchTimer(result.roomCode);
        emitMutation(io, roomManager, result);
        ackOk(ack, null);
      } catch (error) {
        handleActionError(socket, ack, error);
      }
    });

    socket.on('session:end', (_payload, ack) => {
      try {
        const result = roomManager.endSession(socket.id);
        io.to(result.roomCode).emit('session:ended', {
          rankingSessionFinal: result.rankingSessionFinal,
        });
        result.socketIds.forEach((socketId) => {
          io.sockets.sockets.get(socketId)?.leave(result.roomCode);
        });
        clearMismatchTimer(result.roomCode);
        clearReconnectTimersForRoom(result.roomCode);
        ackOk(ack, null);
      } catch (error) {
        handleActionError(socket, ack, error);
      }
    });

    socket.on('card:flip', (rawPayload, ack) => {
      try {
        const payload = flipCardSchema.parse(rawPayload);
        const result = roomManager.flipCard(socket.id, payload.cardId);

        if (result.type === 'ignored') {
          ackOk(ack, null);
          return;
        }

        io.to(result.roomCode).emit('card:revealed', {
          firstCardId: result.firstCardId,
          secondCardId: result.type === 'first' ? undefined : result.secondCardId,
        });
        emitRoomState(io, roomManager, result.roomCode);

        if (result.type === 'match') {
          io.to(result.roomCode).emit('pair:matched', {
            playerId: result.playerId,
            pairKey: result.pairKey,
            roundScore: result.roundScore,
            sessionScore: result.sessionScore,
          });
          if (result.roundEnded) {
            io.to(result.roomCode).emit('round:ended', result.roundEnded);
          }
        }

        if (result.type === 'mismatch') {
          clearMismatchTimer(result.roomCode);
          const timer = setTimeout(() => {
            mismatchTimers.delete(result.roomCode);
            const resolveResult = roomManager.resolveMismatch(result.roomCode);
            if (!resolveResult) {
              return;
            }
            io.to(resolveResult.roomCode).emit('pair:mismatched', {
              currentPlayerId: resolveResult.currentPlayerId,
              nextPlayerId: resolveResult.nextPlayerId,
            });
            io.to(resolveResult.roomCode).emit('turn:changed', { playerId: resolveResult.nextPlayerId });
            emitRoomState(io, roomManager, resolveResult.roomCode);
          }, MISMATCH_HIDE_DELAY_MS);
          mismatchTimers.set(result.roomCode, timer);
        }

        ackOk(ack, null);
      } catch (error) {
        handleActionError(socket, ack, error);
      }
    });

    socket.on('audio:toggle', (rawPayload) => {
      try {
        const payload = audioToggleSchema.parse(rawPayload);
        socket.data.audioEnabled = payload.enabled;
      } catch {
        // Ignora payload invalido para evento de preferencia local.
      }
    });

    socket.on('ping:state', (rawPayload, ack) => {
      try {
        const payload = pingStateSchema.parse(rawPayload);
        const state = roomManager.getRoomView(payload.roomCode);
        if (!state) {
          throw new RoomError('ROOM_NOT_FOUND', 'Sala nao encontrada.');
        }
        socket.emit('room:state', state);
        ackOk(ack, state);
      } catch (error) {
        handleActionError(socket, ack, error);
      }
    });

    socket.on('disconnect', () => {
      const result = roomManager.disconnectSocket(socket.id);
      if (!result) {
        return;
      }
      if (!result.roomDeleted) {
        io.to(result.roomCode).emit('player:reconnect-window', {
          playerId: result.playerId,
          expiresAt: result.expiresAt,
        });
        emitMutation(io, roomManager, result);
        scheduleReconnectExpiry(result.roomCode, result.playerId, result.expiresAt);
      }
    });
  });
}
