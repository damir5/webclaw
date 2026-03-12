import { describe, expect, it, vi } from 'vitest';
import type { BridgeMessage, BridgeMethod } from 'webclaw-shared';
import { WebClawSession } from '../session.js';
import type { WebSocketClient } from '../ws-client.js';

function createResponse(method: BridgeMethod, payload: unknown): BridgeMessage {
  return {
    id: 'test-id',
    type: 'response',
    method,
    payload,
    timestamp: Date.now(),
  };
}

describe('WebClawSession', () => {
  it('stores the last snapshot id after a snapshot request', async () => {
    const requestWithRetry = vi.fn(async () =>
      createResponse('snapshot', {
        snapshotId: 'snap-123',
        text: 'snapshot',
        url: 'https://example.com',
        title: 'Example',
        tabId: 7,
      }),
    );

    const wsClient = {
      requestWithRetry,
    } as unknown as WebSocketClient;

    const session = new WebClawSession(wsClient, { sessionTabId: 7 });
    await session.requestWithSessionTab('snapshot', {});

    expect(session.getState()).toEqual({
      sessionTabId: 7,
      lastSnapshotId: 'snap-123',
    });
  });

  it('tracks direct tab changes from newTab and closeTab', async () => {
    const requestWithRetry = vi
      .fn()
      .mockResolvedValueOnce(createResponse('newTab', { tabId: 11, url: '', title: '' }))
      .mockResolvedValueOnce(createResponse('closeTab', {}));

    const wsClient = {
      requestWithRetry,
    } as unknown as WebSocketClient;

    const session = new WebClawSession(wsClient);

    await session.requestDirect('newTab', {});
    expect(session.getState()).toEqual({
      sessionTabId: 11,
      lastSnapshotId: null,
    });

    await session.requestDirect('closeTab', { tabId: 11 });
    expect(session.getState()).toEqual({
      sessionTabId: null,
      lastSnapshotId: null,
    });
  });
});
