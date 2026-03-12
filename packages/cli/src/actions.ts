import type { BridgeMethod } from 'webclaw-shared';

const SNAPSHOT_METHODS = new Set<BridgeMethod>([
  'click',
  'hover',
  'typeText',
  'selectOption',
  'dropFiles',
]);

export function applySnapshotFallback(
  method: BridgeMethod,
  params: Record<string, unknown>,
  lastSnapshotId: string | null,
): Record<string, unknown> {
  if (!SNAPSHOT_METHODS.has(method)) {
    return params;
  }

  if (params.snapshotId !== undefined) {
    return params;
  }

  if (!lastSnapshotId) {
    throw new Error('No snapshot ID available. Run `webclaw snapshot` first or pass a snapshot ID.');
  }

  return {
    ...params,
    snapshotId: lastSnapshotId,
  };
}
