---
name: webclaw
description: Local CLI browser automation against the real Chrome WebClaw extension. Use when you want browser control without configuring a global MCP server.
---

# webclaw

`webclaw` is a local CLI paired with a background daemon, `webclawd`.

## Quick Start

```bash
webclaw open https://example.com
webclaw snapshot
webclaw click @e2
webclaw type @e3 "hello"
```

## Sessions

Use named sessions to keep tab state across commands:

```bash
webclaw --session docs open https://developer.chrome.com
webclaw --session docs snapshot
webclaw --session docs click @e5
```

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
webclaw tabs list|new|switch|close
webclaw webmcp list
webclaw webmcp invoke <toolName> [jsonArgs]
webclaw daemon status
```
