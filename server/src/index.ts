import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@memoria/shared/protocol';
import { RoomManager } from './game/room-manager.js';
import { registerSocketHandlers } from './socket/handlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function startServer(): Promise<void> {
  const app = Fastify({
    logger: true,
  });

  app.get('/health', async () => ({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }));

  const clientDistPath = join(__dirname, '../../client/dist');
  const clientBuildExists = existsSync(clientDistPath);

  if (clientBuildExists) {
    await app.register(fastifyStatic, {
      root: clientDistPath,
      prefix: '/',
      wildcard: false,
    });

    app.get('/*', async (_request, reply) => reply.sendFile('index.html'));
  } else {
    app.log.warn(
      'Frontend build nao encontrado em client/dist. Em desenvolvimento, rode o client via Vite em paralelo.'
    );
    app.get('/', async () => ({
      message: 'Servidor Memoria online. Build do frontend nao encontrado.',
    }));
  }

  const io = new Server<ClientToServerEvents, ServerToClientEvents>(app.server, {
    cors: {
      origin: true,
      credentials: true,
    },
  });

  const roomManager = new RoomManager();
  registerSocketHandlers(io, roomManager);

  const port = Number(process.env.PORT || 3000);
  await app.listen({
    host: '0.0.0.0',
    port,
  });
}

startServer().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error);
  process.exit(1);
});
