#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BridgeMethod } from 'webclaw-shared';
import { resolveWebClawConfig } from './config.js';
import { executeBridgeMethod, sendDaemonRequest } from './client.js';

interface GlobalOptions {
  session?: string;
  json: boolean;
  configPath?: string;
}

function printHelp(): void {
  console.log(`webclaw - local CLI for WebClaw

Usage:
  webclaw open <url>
  webclaw snapshot
  webclaw click <ref> [snapshotId]
  webclaw hover <ref> [snapshotId]
  webclaw type <ref> <text> [snapshotId]
  webclaw select <ref> <value> [snapshotId]
  webclaw eval <expression>
  webclaw screenshot [path]
  webclaw tabs list
  webclaw tabs new [url]
  webclaw tabs switch <tabId>
  webclaw tabs close <tabId>
  webclaw back
  webclaw forward
  webclaw reload
  webclaw wait [timeoutMs]
  webclaw webmcp list
  webclaw webmcp invoke <toolName> [jsonArgs]
  webclaw session
  webclaw session list
  webclaw daemon start|stop|status

Flags:
  --session <name>    Use a named session
  --json              Emit JSON
  --config <path>     Load an extra config file
`);
}

function parseGlobalOptions(argv: string[]): { options: GlobalOptions; positionals: string[] } {
  const options: GlobalOptions = { json: false };
  const positionals: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--json') {
      options.json = true;
      continue;
    }
    if (token === '--session') {
      options.session = argv[index + 1];
      index += 1;
      continue;
    }
    if (token === '--config') {
      options.configPath = argv[index + 1];
      index += 1;
      continue;
    }
    if (token === '--help' || token === '-h') {
      printHelp();
      process.exit(0);
    }
    positionals.push(token);
  }

  return { options, positionals };
}

function emit(result: unknown, asJson: boolean): void {
  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (typeof result === 'string') {
    console.log(result);
    return;
  }

  console.log(JSON.stringify(result, null, 2));
}

function requireNumber(raw: string | undefined, label: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value)) {
    throw new Error(`Invalid ${label}: ${raw ?? '(missing)'}`);
  }
  return value;
}

async function execute(
  method: BridgeMethod,
  params: Record<string, unknown>,
  sessionName: string,
  asJson: boolean,
  cwd = process.cwd(),
  configPath?: string,
): Promise<void> {
  const config = resolveWebClawConfig(cwd, { session: sessionName, configPath });
  const response = await executeBridgeMethod(config, sessionName, method, params);
  if (!response.ok) {
    throw new Error(response.error?.message ?? 'Unknown daemon error');
  }

  if (method === 'snapshot') {
    const data = response.data as {
      title: string;
      url: string;
      snapshotId: string;
      text: string;
    };
    emit(
      asJson
        ? data
        : `Page: ${data.title}\nURL: ${data.url}\nSnapshot ID: ${data.snapshotId}\n\n${data.text}`,
      asJson,
    );
    return;
  }

  if (method === 'screenshot') {
    const data = response.data as { dataUrl: string; tabId: number };
    if (asJson) {
      emit(data, true);
      return;
    }

    const base64 = data.dataUrl.replace(/^data:image\/png;base64,/, '');
    const outputPath = resolve(
      process.cwd(),
      typeof params.savePath === 'string'
        ? params.savePath
        : `webclaw-screenshot-${Date.now()}.png`,
    );
    writeFileSync(outputPath, Buffer.from(base64, 'base64'));
    emit(`Screenshot saved to ${outputPath}`, false);
    return;
  }

  emit(response.data ?? { ok: true }, asJson);
}

async function main(): Promise<void> {
  const { options, positionals } = parseGlobalOptions(process.argv.slice(2));
  if (positionals.length === 0) {
    printHelp();
    return;
  }

  const sessionName = options.session ?? resolveWebClawConfig(process.cwd(), {
    configPath: options.configPath,
  }).defaultSession;
  const [command, ...rest] = positionals;

  switch (command) {
    case 'open':
      await execute('navigate', { url: rest[0] }, sessionName, options.json, process.cwd(), options.configPath);
      return;
    case 'snapshot':
      await execute('snapshot', {}, sessionName, options.json, process.cwd(), options.configPath);
      return;
    case 'click':
      await execute(
        'click',
        { ref: rest[0], ...(rest[1] ? { snapshotId: rest[1] } : {}) },
        sessionName,
        options.json,
        process.cwd(),
        options.configPath,
      );
      return;
    case 'hover':
      await execute(
        'hover',
        { ref: rest[0], ...(rest[1] ? { snapshotId: rest[1] } : {}) },
        sessionName,
        options.json,
        process.cwd(),
        options.configPath,
      );
      return;
    case 'type':
      await execute(
        'typeText',
        { ref: rest[0], text: rest[1], ...(rest[2] ? { snapshotId: rest[2] } : {}) },
        sessionName,
        options.json,
        process.cwd(),
        options.configPath,
      );
      return;
    case 'select':
      await execute(
        'selectOption',
        { ref: rest[0], value: rest[1], ...(rest[2] ? { snapshotId: rest[2] } : {}) },
        sessionName,
        options.json,
        process.cwd(),
        options.configPath,
      );
      return;
    case 'eval':
      await execute('evaluate', { expression: rest.join(' ') }, sessionName, options.json, process.cwd(), options.configPath);
      return;
    case 'screenshot':
      await execute(
        'screenshot',
        rest[0] ? { savePath: rest[0] } : {},
        sessionName,
        options.json,
        process.cwd(),
        options.configPath,
      );
      return;
    case 'back':
      await execute('goBack', {}, sessionName, options.json, process.cwd(), options.configPath);
      return;
    case 'forward':
      await execute('goForward', {}, sessionName, options.json, process.cwd(), options.configPath);
      return;
    case 'reload':
      await execute('reload', {}, sessionName, options.json, process.cwd(), options.configPath);
      return;
    case 'wait':
      await execute(
        'waitForNavigation',
        rest[0] ? { timeoutMs: requireNumber(rest[0], 'timeoutMs') } : {},
        sessionName,
        options.json,
        process.cwd(),
        options.configPath,
      );
      return;
    case 'tabs': {
      const [subcommand] = rest;
      if (subcommand === 'list') {
        await execute('listTabs', {}, sessionName, options.json, process.cwd(), options.configPath);
        return;
      }
      if (subcommand === 'new') {
        await execute(
          'newTab',
          rest[1] ? { url: rest[1] } : {},
          sessionName,
          options.json,
          process.cwd(),
          options.configPath,
        );
        return;
      }
      if (subcommand === 'switch') {
        await execute(
          'switchTab',
          { tabId: requireNumber(rest[1], 'tabId') },
          sessionName,
          options.json,
          process.cwd(),
          options.configPath,
        );
        return;
      }
      if (subcommand === 'close') {
        await execute(
          'closeTab',
          { tabId: requireNumber(rest[1], 'tabId') },
          sessionName,
          options.json,
          process.cwd(),
          options.configPath,
        );
        return;
      }
      throw new Error(`Unknown tabs subcommand: ${subcommand ?? '(missing)'}`);
    }
    case 'webmcp': {
      const [subcommand] = rest;
      if (subcommand === 'list') {
        await execute('listWebMCPTools', {}, sessionName, options.json, process.cwd(), options.configPath);
        return;
      }
      if (subcommand === 'invoke') {
        const args = rest[2] ? JSON.parse(rest[2]) as Record<string, unknown> : {};
        await execute(
          'invokeWebMCPTool',
          { toolName: rest[1], args },
          sessionName,
          options.json,
          process.cwd(),
          options.configPath,
        );
        return;
      }
      throw new Error(`Unknown webmcp subcommand: ${subcommand ?? '(missing)'}`);
    }
    case 'session': {
      const config = resolveWebClawConfig(process.cwd(), {
        session: sessionName,
        configPath: options.configPath,
      });

      if (rest[0] === 'list') {
        const response = await sendDaemonRequest(config, { type: 'session-list' });
        if (!response.ok) {
          throw new Error(response.error?.message ?? 'Failed to list sessions');
        }
        emit(response.data ?? [], options.json);
        return;
      }

      emit(sessionName, options.json);
      return;
    }
    case 'daemon': {
      const config = resolveWebClawConfig(process.cwd(), {
        session: sessionName,
        configPath: options.configPath,
      });
      const subcommand = rest[0];
      if (subcommand === 'start') {
        const response = await sendDaemonRequest(config, { type: 'health' }, true);
        if (!response.ok) {
          throw new Error(response.error?.message ?? 'Failed to start daemon');
        }
        emit(response.data ?? { status: 'ok' }, options.json);
        return;
      }
      if (subcommand === 'stop') {
        const response = await sendDaemonRequest(config, { type: 'stop' }, false);
        if (!response.ok) {
          throw new Error(response.error?.message ?? 'Failed to stop daemon');
        }
        emit(response.data ?? { status: 'stopping' }, options.json);
        return;
      }
      if (subcommand === 'status') {
        const response = await sendDaemonRequest(config, { type: 'health' }, false);
        if (!response.ok) {
          throw new Error(response.error?.message ?? 'Daemon is not running');
        }
        emit(response.data ?? { status: 'ok' }, options.json);
        return;
      }
      throw new Error(`Unknown daemon subcommand: ${subcommand ?? '(missing)'}`);
    }
    default:
      throw new Error(`Unknown command: ${command}`);
  }
}

main().catch((error) => {
  console.error(`[webclaw] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
