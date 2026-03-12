import type { BridgeMessage, BridgeMethod } from 'webclaw-shared';
import { WebSocketClient } from './ws-client.js';

export interface WebClawSessionState {
  sessionTabId: number | null;
  lastSnapshotId: string | null;
}

export class WebClawSession {
  private sessionTabId: number | null;
  private lastSnapshotId: string | null;

  constructor(
    private readonly wsClient: WebSocketClient,
    initialState: Partial<WebClawSessionState> = {},
  ) {
    this.sessionTabId = initialState.sessionTabId ?? null;
    this.lastSnapshotId = initialState.lastSnapshotId ?? null;
  }

  getState(): WebClawSessionState {
    return {
      sessionTabId: this.sessionTabId,
      lastSnapshotId: this.lastSnapshotId,
    };
  }

  setState(state: Partial<WebClawSessionState>): void {
    if (state.sessionTabId !== undefined) {
      this.sessionTabId = state.sessionTabId;
      if (state.sessionTabId === null) {
        this.lastSnapshotId = null;
      }
    }

    if (state.lastSnapshotId !== undefined) {
      this.lastSnapshotId = state.lastSnapshotId;
    }
  }

  getLastSnapshotId(): string | null {
    return this.lastSnapshotId;
  }

  async requestWithSessionTab(
    method: BridgeMethod,
    params: Record<string, unknown>,
    requestedTabId?: number,
  ): Promise<BridgeMessage> {
    const resolvedTabId = await this.resolveTabId(requestedTabId);
    const response = await this.wsClient.requestWithRetry(method, {
      ...params,
      tabId: resolvedTabId,
    });

    if (
      response.type === 'error' &&
      requestedTabId === undefined &&
      this.sessionTabId !== null
    ) {
      const errorObj = response.payload as { code?: string };
      if (errorObj?.code === 'TAB_NOT_FOUND') {
        this.sessionTabId = null;
        this.lastSnapshotId = null;

        const newTabId = await this.resolveTabId(undefined);
        const retried = await this.wsClient.requestWithRetry(method, {
          ...params,
          tabId: newTabId,
        });
        this.captureStateFromResponse(method, retried);
        return retried;
      }
    }

    this.captureStateFromResponse(method, response);
    return response;
  }

  async requestDirect(
    method: BridgeMethod,
    params: Record<string, unknown> = {},
  ): Promise<BridgeMessage> {
    const response = await this.wsClient.requestWithRetry(method, params);
    this.captureStateFromResponse(method, response, params);
    return response;
  }

  async requestDialog(
    params: { action: string; promptText?: string },
    requestedTabId?: number,
  ): Promise<BridgeMessage> {
    return this.wsClient.requestWithRetry('handleDialog', {
      ...params,
      tabId: requestedTabId ?? this.sessionTabId ?? undefined,
    });
  }

  private async resolveTabId(requestedTabId?: number): Promise<number> {
    if (requestedTabId !== undefined) {
      return requestedTabId;
    }

    if (this.sessionTabId !== null) {
      return this.sessionTabId;
    }

    const response = await this.wsClient.requestWithRetry('newTab', {});
    if (response.type === 'error') {
      throw new Error('Failed to create session tab');
    }

    const result = response.payload as { tabId: number };
    this.sessionTabId = result.tabId;
    this.lastSnapshotId = null;
    return result.tabId;
  }

  private captureStateFromResponse(
    method: BridgeMethod,
    response: BridgeMessage,
    requestParams: Record<string, unknown> = {},
  ): void {
    if (response.type === 'error') {
      return;
    }

    const payload = response.payload as { tabId?: number; snapshotId?: string };

    if (method === 'newTab' || method === 'switchTab') {
      if (typeof payload.tabId === 'number') {
        this.sessionTabId = payload.tabId;
        this.lastSnapshotId = null;
      }
      return;
    }

    if (method === 'closeTab') {
      const closedTabId = requestParams.tabId;
      if (
        typeof closedTabId === 'number' &&
        this.sessionTabId !== null &&
        closedTabId === this.sessionTabId
      ) {
        this.sessionTabId = null;
        this.lastSnapshotId = null;
      }
      return;
    }

    if (method === 'snapshot' && typeof payload.snapshotId === 'string') {
      this.lastSnapshotId = payload.snapshotId;
    }
  }
}
