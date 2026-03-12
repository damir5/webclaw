import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SessionStore } from './session-store.js';

describe('SessionStore', () => {
  it('saves and lists persisted sessions', () => {
    const dir = mkdtempSync(join(tmpdir(), 'webclaw-sessions-'));
    const store = new SessionStore(dir);

    store.save('alpha', { sessionTabId: 7, lastSnapshotId: 'snap-1' });
    store.save('beta', { sessionTabId: null, lastSnapshotId: null });

    expect(store.load('alpha')).toMatchObject({
      name: 'alpha',
      sessionTabId: 7,
      lastSnapshotId: 'snap-1',
    });
    expect(store.list().map((session) => session.name)).toEqual(['alpha', 'beta']);
  });
});
