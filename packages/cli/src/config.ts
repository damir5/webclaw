import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';

export interface WebClawFileConfig {
  defaultSession?: string;
  socketPath?: string;
}

export interface ResolvedWebClawConfig {
  homeDir: string;
  runDir: string;
  sessionsDir: string;
  socketPath: string;
  defaultSession: string;
}

export interface ConfigOverrides {
  configPath?: string;
  session?: string;
}

function definedConfig(
  config: WebClawFileConfig,
): WebClawFileConfig {
  return Object.fromEntries(
    Object.entries(config).filter(([, value]) => value !== undefined),
  ) as WebClawFileConfig;
}

function readJsonConfig(path: string): WebClawFileConfig {
  if (!existsSync(path)) {
    return {};
  }

  try {
    const raw = readFileSync(path, 'utf8');
    return JSON.parse(raw) as WebClawFileConfig;
  } catch {
    throw new Error(`Invalid config file: ${path}`);
  }
}

function resolvePath(cwd: string, value: string): string {
  return isAbsolute(value) ? value : resolve(cwd, value);
}

function defaultSocketPath(homeDir: string): string {
  if (process.platform === 'win32') {
    return '\\\\.\\pipe\\webclawd';
  }

  return join(homeDir, 'run', 'webclawd.sock');
}

export function resolveWebClawConfig(
  cwd = process.cwd(),
  overrides: ConfigOverrides = {},
): ResolvedWebClawConfig {
  const homeDir = process.env.WEBCLAW_HOME || join(homedir(), '.webclaw');
  const userConfig = readJsonConfig(join(homeDir, 'config.json'));
  const projectConfig = readJsonConfig(join(cwd, 'webclaw.json'));
  const explicitConfigPath = overrides.configPath ?? process.env.WEBCLAW_CONFIG;
  const explicitConfig = explicitConfigPath
    ? readJsonConfig(resolvePath(cwd, explicitConfigPath))
    : {};

  const envConfig = definedConfig({
    defaultSession: process.env.WEBCLAW_SESSION,
    socketPath: process.env.WEBCLAW_SOCKET_PATH,
  });

  const merged: WebClawFileConfig = {
    ...userConfig,
    ...projectConfig,
    ...explicitConfig,
    ...envConfig,
    ...(overrides.session ? { defaultSession: overrides.session } : {}),
  };

  const socketPath = merged.socketPath
    ? resolvePath(cwd, merged.socketPath)
    : defaultSocketPath(homeDir);

  return {
    homeDir,
    runDir: join(homeDir, 'run'),
    sessionsDir: join(homeDir, 'sessions'),
    socketPath,
    defaultSession: merged.defaultSession || 'default',
  };
}

export function ensureRuntimeDirs(config: ResolvedWebClawConfig): void {
  mkdirSync(config.homeDir, { recursive: true });
  mkdirSync(config.sessionsDir, { recursive: true });
  if (process.platform !== 'win32') {
    mkdirSync(config.runDir, { recursive: true });
  }
}
