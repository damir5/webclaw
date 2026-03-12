import { randomUUID } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { Socket, connect as connectSocket } from 'node:net';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import type { BridgeMethod } from 'webclaw-shared';
import type { ResolvedWebClawConfig } from './config.js';
import { decodeMessage, encodeMessage, type DaemonRequest, type DaemonResponse } from './protocol.js';

async function sendMessage(
  socketPath: string,
  request: DaemonRequest,
): Promise<DaemonResponse> {
  return new Promise((resolvePromise, reject) => {
    const socket = connectSocket(socketPath);
    let buffer = '';

    socket.setEncoding('utf8');
    socket.on('connect', () => {
      socket.write(encodeMessage(request));
    });

    socket.on('data', (chunk) => {
      buffer += chunk;
      const newlineIndex = buffer.indexOf('\n');
      if (newlineIndex === -1) {
        return;
      }

      const line = buffer.slice(0, newlineIndex);
      socket.end();
      resolvePromise(decodeMessage<DaemonResponse>(line));
    });

    socket.on('error', reject);
  });
}

async function waitForHealth(config: ResolvedWebClawConfig): Promise<void> {
  const deadline = Date.now() + 10_000;

  while (Date.now() < deadline) {
    try {
      const response = await sendMessage(config.socketPath, {
        id: randomUUID(),
        type: 'health',
      });
      if (response.ok) {
        return;
      }
    } catch {
      // Keep polling until daemon is ready.
    }

    await new Promise((resolvePromise) => setTimeout(resolvePromise, 200));
  }

  throw new Error('Timed out waiting for webclawd to start');
}

async function startDetachedDaemon(config: ResolvedWebClawConfig): Promise<void> {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const daemonEntry = resolve(__dirname, 'daemon-entry.js');
  const child = spawn(process.execPath, [daemonEntry], {
    detached: true,
    stdio: 'ignore',
    env: {
      ...process.env,
      WEBCLAW_HOME: config.homeDir,
      WEBCLAW_SOCKET_PATH: config.socketPath,
      WEBCLAW_SESSION: config.defaultSession,
    },
  });
  child.unref();
  await waitForHealth(config);
}

export async function sendDaemonRequest(
  config: ResolvedWebClawConfig,
  request: Omit<DaemonRequest, 'id'>,
  autoStart = true,
): Promise<DaemonResponse> {
  const payload: DaemonRequest = {
    ...request,
    id: randomUUID(),
  };

  try {
    return await sendMessage(config.socketPath, payload);
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (
      autoStart &&
      (err.code === 'ENOENT' || err.code === 'ECONNREFUSED')
    ) {
      await startDetachedDaemon(config);
      return sendMessage(config.socketPath, payload);
    }
    throw err;
  }
}

export async function executeBridgeMethod(
  config: ResolvedWebClawConfig,
  sessionName: string,
  method: BridgeMethod,
  params: Record<string, unknown>,
): Promise<DaemonResponse> {
  return sendDaemonRequest(config, {
    type: 'execute',
    sessionName,
    method,
    params,
  });
}
