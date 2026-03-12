---
name: webclaw
description: >
  Browser automation via the WebClaw CLI against the real Chrome WebClaw extension.
  Use when tasks need browser control without a global MCP server: open pages,
  take snapshots, click refs, fill forms, switch or recover tabs, or reuse a
  named browser session across shell commands. Prefer this when you want a
  daemon-backed CLI bound to real Chrome tabs instead of global MCP setup.
---

# webclaw

Browser automation against the real Chrome profile through the WebClaw extension.
The CLI talks to a local daemon, `webclawd`, which persists session state between commands.

Binary: `webclaw`

Repo fallback if the binary is not installed globally:

```bash
node packages/cli/dist/cli.js <command>
```

## Quick Start

```bash
webclaw open https://example.com
webclaw snapshot
webclaw click @e2
webclaw type @e3 "hello"
webclaw screenshot page.png
```

## Core Workflow

1. `open <url>` to bind or reuse the session tab.
2. `snapshot` to get the current page text and semantic `@ref` labels.
3. `click`, `hover`, `type`, or `select` using those refs.
4. `wait`, `reload`, `back`, or `forward` when navigation state changes.
5. `screenshot` or `eval` to verify results.

Take a fresh `snapshot` after navigation or meaningful DOM changes. Old refs can go stale.

## Sessions

Use named sessions to keep tab state across commands:

```bash
webclaw --session docs open https://developer.chrome.com
webclaw --session docs snapshot
webclaw --session docs click @e5
webclaw --session docs session
webclaw session list
```

If the session tab was closed, the next session-scoped `open` recreates it and updates the saved session.

## Daemon

```bash
webclaw daemon start
webclaw daemon status --json
webclaw daemon stop
```

The daemon auto-starts on normal commands. Use explicit daemon commands only for debugging or cleanup.

## Tabs

```bash
webclaw tabs list
webclaw tabs new https://example.org
webclaw tabs switch 123
webclaw tabs close 123
```

`tabs` commands operate on raw Chrome tab IDs. Session commands operate on the session-bound tab.

## Useful Commands

```bash
webclaw open <url>
webclaw snapshot
webclaw click <ref> [snapshotId]
webclaw hover <ref> [snapshotId]
webclaw type <ref> <text> [snapshotId]
webclaw select <ref> <value> [snapshotId]
webclaw eval <expression>
webclaw screenshot [path]
webclaw back
webclaw forward
webclaw reload
webclaw wait [timeoutMs]
webclaw tabs list|new|switch|close
webclaw webmcp list
webclaw webmcp invoke <toolName> [jsonArgs]
webclaw session
webclaw session list
webclaw daemon start|stop|status
```

## Key Flags

| Flag | Purpose |
|---|---|
| `--session <name>` | Use an isolated named session |
| `--json` | JSON output for automation |
| `--config <path>` | Load an extra config file |

## Caveats

- WebClaw depends on the Chrome extension being installed and connected.
- It drives the real browser, so it needs a GUI Chrome session rather than pure headless CI.
- Prefer `snapshot` refs over guessing selectors. `@eN` refs are only valid for the current DOM state.
- `snapshot` is the agent-facing semantic view of the page. If something is missing there, it is usually not safely interactable yet.
- If `snapshot` fails to inject or `eval` says `Unknown method`, reload the extension build in Chrome.
- `screenshot` captures the visible real browser tab, not a headless page.

## Recovery Pattern

When an action fails because the page changed:

1. Re-run `snapshot`.
2. Find the new `@ref`.
3. Retry the action with the fresh ref.

If the browser state looks wrong, run `webclaw tabs list` or open the WebClaw sidepanel in Chrome to compare the live page with the agent view.

## Full Command Reference

See [references/commands.md](references/commands.md) for commands, flags, config paths, and recovery notes.
