import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { WebClawSessionState } from 'webclaw-mcp';

export interface StoredSessionState extends WebClawSessionState {
  name: string;
  updatedAt: string;
}

function sessionFileName(name: string): string {
  if (!/^[A-Za-z0-9._-]+$/.test(name)) {
    throw new Error(`Invalid session name: ${name}`);
  }

  return `${name}.json`;
}

export class SessionStore {
  constructor(private readonly sessionsDir: string) {}

  load(name: string): StoredSessionState | null {
    const filePath = join(this.sessionsDir, sessionFileName(name));
    if (!existsSync(filePath)) {
      return null;
    }

    return JSON.parse(readFileSync(filePath, 'utf8')) as StoredSessionState;
  }

  save(name: string, state: WebClawSessionState): StoredSessionState {
    mkdirSync(this.sessionsDir, { recursive: true });

    const stored: StoredSessionState = {
      name,
      sessionTabId: state.sessionTabId,
      lastSnapshotId: state.lastSnapshotId,
      updatedAt: new Date().toISOString(),
    };

    writeFileSync(
      join(this.sessionsDir, sessionFileName(name)),
      JSON.stringify(stored, null, 2),
    );
    return stored;
  }

  list(): StoredSessionState[] {
    if (!existsSync(this.sessionsDir)) {
      return [];
    }

    return readdirSync(this.sessionsDir)
      .filter((entry) => entry.endsWith('.json'))
      .map((entry) =>
        JSON.parse(readFileSync(join(this.sessionsDir, entry), 'utf8')) as StoredSessionState,
      )
      .sort((left, right) => left.name.localeCompare(right.name));
  }
}
