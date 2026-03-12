#!/usr/bin/env node
import { resolveWebClawConfig } from './config.js';
import { startDaemon } from './daemon.js';

const config = resolveWebClawConfig(process.cwd());

startDaemon(config).catch((error) => {
  console.error(`[webclawd] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
