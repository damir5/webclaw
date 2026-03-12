import { createServer, Socket, connect as connectSocket } from 'node:net';
import { unlinkSync } from 'node:fs';
import { WebSocketClient, WebClawSession } from 'webclaw-mcp';
import {
  WEBSOCKET_DEFAULT_PORT,
  WEBSOCKET_PORT_ENV,
  WEBSOCKET_PORT_RANGE_SIZE,
} from 'webclaw-shared';
import { applySnapshotFallback } from './actions.js';
import { ensureRuntimeDirs, type ResolvedWebClawConfig } from './config.js';
import { decodeMessage, encodeMessage, type DaemonRequest, type DaemonResponse } from './protocol.js';
import { SessionStore } from './session-store.js';

class DaemonSessionRegistry {
  private readonly sessions = new Map<string, WebClawSession>();

  constructor(
    private readonly wsClient: WebSocketClient,
    private readonly store: SessionStore,
  ) {}

  get(name: string): WebClawSession {
    const existing = this.sessions.get(name);
    if (existing) {
      return existing;
    }

    const stored = this.store.load(name);
    const session = new WebClawSession(this.wsClient, stored ?? undefined);
    this.sessions.set(name, session);
    return session;
  }

  save(name: string): void {
    const session = this.get(name);
    this.store.save(name, session.getState());
  }

  list() {
    return this.store.list();
  }
}

async function createBridgeClient(): Promise<{ wsClient: WebSocketClient; boundPort: number }> {
  const explicitPort = process.env[WEBSOCKET_PORT_ENV]
    ? Number(process.env[WEBSOCKET_PORT_ENV])
    : null;

  if (explicitPort !== null) {
    const wsClient = await WebSocketClient.create(explicitPort);
    return { wsClient, boundPort: explicitPort };
  }

  for (let offset = 0; offset < WEBSOCKET_PORT_RANGE_SIZE; offset += 1) {
    const port = WEBSOCKET_DEFAULT_PORT + offset;
    try {
      const wsClient = await WebSocketClient.create(port);
      return { wsClient, boundPort: port };
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      if (err.code === 'EADDRINUSE') {
        continue;
      }
      throw err;
    }
  }

  throw new Error(
    `All WebClaw ports are busy in range ${WEBSOCKET_DEFAULT_PORT}-${WEBSOCKET_DEFAULT_PORT + WEBSOCKET_PORT_RANGE_SIZE - 1}`,
  );
}

async function canConnect(socketPath: string): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connectSocket(socketPath, () => {
      socket.destroy();
      resolve(true);
    });

    socket.on('error', () => {
      resolve(false);
    });
  });
}

function removeUnixSocketIfPresent(socketPath: string): void {
  if (process.platform === 'win32') {
    return;
  }

  try {
    unlinkSync(socketPath);
  } catch {
    // Ignore stale or missing socket cleanup errors.
  }
}

async function listen(server: ReturnType<typeof createServer>, socketPath: string): Promise<void> {
  if (process.platform !== 'win32') {
    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(socketPath, resolve);
      });
      return;
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      if (err.code !== 'EADDRINUSE') {
        throw err;
      }
    }

    if (await canConnect(socketPath)) {
      throw new Error(`Daemon already running at ${socketPath}`);
    }

    removeUnixSocketIfPresent(socketPath);
  }

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(socketPath, resolve);
  });
}

export async function startDaemon(config: ResolvedWebClawConfig): Promise<void> {
  ensureRuntimeDirs(config);

  const store = new SessionStore(config.sessionsDir);
  const { wsClient, boundPort } = await createBridgeClient();
  const registry = new DaemonSessionRegistry(wsClient, store);
  let shuttingDown = false;

  const closeServer = async (server: ReturnType<typeof createServer>) => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await wsClient.close();
    removeUnixSocketIfPresent(config.socketPath);
  };

  const server = createServer((socket) => {
    let buffer = '';

    socket.setEncoding('utf8');
    socket.on('data', async (chunk) => {
      buffer += chunk;

      while (buffer.includes('\n')) {
        const newlineIndex = buffer.indexOf('\n');
        const line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);

        if (!line.trim()) {
          continue;
        }

        const request = decodeMessage<DaemonRequest>(line);
        const response = await handleRequest(request, registry, boundPort);
        socket.write(encodeMessage(response));

        if (request.type === 'stop') {
          await closeServer(server);
        }
      }
    });
  });

  await listen(server, config.socketPath);

  const shutdown = async () => {
    await closeServer(server);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  process.stderr.write(`[webclawd] listening on ${config.socketPath}\n`);
}

async function handleRequest(
  request: DaemonRequest,
  registry: DaemonSessionRegistry,
  boundPort: number,
): Promise<DaemonResponse> {
  try {
    switch (request.type) {
      case 'health':
        return {
          id: request.id,
          ok: true,
          data: { status: 'ok', websocketPort: boundPort },
        };

      case 'session-list':
        return {
          id: request.id,
          ok: true,
          data: registry.list(),
        };

      case 'stop':
        return {
          id: request.id,
          ok: true,
          data: { status: 'stopping' },
        };

      case 'execute': {
        if (!request.method) {
          throw new Error('Missing bridge method');
        }

        const sessionName = request.sessionName || 'default';
        const session = registry.get(sessionName);
        const params = applySnapshotFallback(
          request.method,
          request.params ?? {},
          session.getLastSnapshotId(),
        );

        let response;
        if (request.method === 'handleDialog') {
          response = await session.requestDialog(
            {
              action: String(params.action ?? 'dismiss'),
              promptText: typeof params.promptText === 'string' ? params.promptText : undefined,
            },
            typeof params.tabId === 'number' ? params.tabId : undefined,
          );
        } else if (
          request.method === 'newTab' ||
          request.method === 'listTabs' ||
          request.method === 'switchTab' ||
          request.method === 'closeTab'
        ) {
          response = await session.requestDirect(request.method, params);
        } else {
          response = await session.requestWithSessionTab(
            request.method,
            params,
            typeof params.tabId === 'number' ? params.tabId : undefined,
          );
        }

        registry.save(sessionName);

        if (response.type === 'error') {
          return {
            id: request.id,
            ok: false,
            error: response.payload as { code?: string; message: string },
          };
        }

        return {
          id: request.id,
          ok: true,
          data: response.payload,
        };
      }
    }
  } catch (error) {
    return {
      id: request.id,
      ok: false,
      error: {
        message: error instanceof Error ? error.message : String(error),
      },
    };
  }
}
