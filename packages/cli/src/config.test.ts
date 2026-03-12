import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { resolveWebClawConfig } from './config.js';

const envKeys = ['WEBCLAW_HOME', 'WEBCLAW_SOCKET_PATH', 'WEBCLAW_SESSION', 'WEBCLAW_CONFIG'] as const;

describe('resolveWebClawConfig', () => {
  afterEach(() => {
    for (const key of envKeys) {
      delete process.env[key];
    }
  });

  it('merges user, project, and env config with env precedence', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'webclaw-config-'));
    const homeDir = join(cwd, 'home');

    mkdirSync(homeDir, { recursive: true });
    writeFileSync(
      join(homeDir, 'config.json'),
      JSON.stringify({ defaultSession: 'user-session', socketPath: './user.sock' }),
    );
    writeFileSync(
      join(cwd, 'webclaw.json'),
      JSON.stringify({ defaultSession: 'project-session' }),
    );

    process.env.WEBCLAW_HOME = homeDir;
    process.env.WEBCLAW_SESSION = 'env-session';

    const config = resolveWebClawConfig(cwd);

    expect(config.defaultSession).toBe('env-session');
    expect(config.sessionsDir).toBe(join(homeDir, 'sessions'));
    expect(config.socketPath).toBe(join(cwd, 'user.sock'));
  });
});
