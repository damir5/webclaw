# webclaw Command Reference

Binary: `webclaw`

Repo fallback: `node packages/cli/dist/cli.js`

## Core Commands

| Command | Description |
|---|---|
| `open <url>` | Navigate the session tab to a URL |
| `snapshot` | Capture page text and `@ref` labels |
| `click <ref> [snapshotId]` | Click an element by snapshot ref |
| `hover <ref> [snapshotId]` | Hover an element by snapshot ref |
| `type <ref> <text> [snapshotId]` | Type into an element by ref |
| `select <ref> <value> [snapshotId]` | Select an option by ref |
| `eval <expression>` | Evaluate JavaScript in the page |
| `screenshot [path]` | Save a PNG of the visible tab |

## Navigation

| Command | Description |
|---|---|
| `back` | Go back in history on the session tab |
| `forward` | Go forward in history |
| `reload` | Reload the session tab |
| `wait [timeoutMs]` | Wait for navigation completion |

## Tabs

| Command | Description |
|---|---|
| `tabs list` | List open Chrome tabs |
| `tabs new [url]` | Open a new tab |
| `tabs switch <tabId>` | Focus a tab by Chrome tab ID |
| `tabs close <tabId>` | Close a tab by Chrome tab ID |

## WebMCP

| Command | Description |
|---|---|
| `webmcp list` | List page-exposed WebMCP tools |
| `webmcp invoke <toolName> [jsonArgs]` | Invoke a page WebMCP tool |

## Sessions

| Command | Description |
|---|---|
| `session` | Print current session name |
| `session list` | List saved sessions and bound tab IDs |

Use `--session <name>` to bind commands to a named session:

```bash
webclaw --session docs open https://developer.chrome.com
webclaw --session docs snapshot
```

If the saved tab was closed, the next `open` on that session creates a new tab and repairs the saved session state.

## Daemon

| Command | Description |
|---|---|
| `daemon start` | Start the local daemon |
| `daemon status` | Check daemon health and bound WebSocket port |
| `daemon stop` | Stop the daemon |

The daemon usually auto-starts. Manual control is mainly for debugging.

## Global Flags

| Flag | Description |
|---|---|
| `--session <name>` | Use a named persisted session |
| `--json` | Emit JSON output |
| `--config <path>` | Load an extra config file |

## Configuration

Config precedence, lowest to highest:

1. `~/.webclaw/config.json`
2. Project config in the current repo
3. Environment variables
4. CLI flags

Session state is stored under `~/.webclaw/sessions`.

## Recovery Notes

- After navigation, take a fresh `snapshot`. Old refs can be stale.
- If `snapshot` fails to inject, reload the WebClaw extension in Chrome.
- If `eval` returns `Unknown method`, the Chrome extension runtime is older than the CLI build.
- `screenshot` works on the visible real browser tab and can fail if the extension permissions or runtime are stale.
- This workflow needs a real GUI Chrome session. It is not a pure headless browser skill.
