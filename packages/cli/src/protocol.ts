import type { BridgeMethod } from 'webclaw-shared';

export interface DaemonRequest {
  id: string;
  type: 'health' | 'stop' | 'execute' | 'session-list';
  sessionName?: string;
  method?: BridgeMethod;
  params?: Record<string, unknown>;
}

export interface DaemonError {
  code?: string;
  message: string;
}

export interface DaemonResponse {
  id: string;
  ok: boolean;
  data?: unknown;
  error?: DaemonError;
}

export function encodeMessage(message: DaemonRequest | DaemonResponse): string {
  return `${JSON.stringify(message)}\n`;
}

export function decodeMessage<T>(line: string): T {
  return JSON.parse(line) as T;
}
