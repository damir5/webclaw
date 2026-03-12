import { describe, expect, it } from 'vitest';
import { applySnapshotFallback } from './actions.js';

describe('applySnapshotFallback', () => {
  it('uses the previous snapshot for ref-based actions', () => {
    expect(
      applySnapshotFallback('click', { ref: '@e1' }, 'snap-123'),
    ).toEqual({ ref: '@e1', snapshotId: 'snap-123' });
  });

  it('does not override an explicit snapshot id', () => {
    expect(
      applySnapshotFallback('hover', { ref: '@e1', snapshotId: 'snap-456' }, 'snap-123'),
    ).toEqual({ ref: '@e1', snapshotId: 'snap-456' });
  });

  it('does not require snapshots for non-ref actions', () => {
    expect(applySnapshotFallback('navigate', { url: 'https://example.com' }, null)).toEqual({
      url: 'https://example.com',
    });
  });
});
