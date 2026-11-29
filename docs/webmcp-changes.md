# Upstream WebMCP changes

How this library tracks browser / W3C surface changes, and what we did about each one.

When the weekly watch opens a [`webmcp-upstream`](https://github.com/thorsten-wolf-neptune/ui5-webmcp/labels/webmcp-upstream) issue, review it here: either append a new entry or mark an existing one updated.

## How watching works

| Piece | Role |
|-------|------|
| [`.github/workflows/webmcp-upstream.yml`](../.github/workflows/webmcp-upstream.yml) | Mondays 07:00 UTC (+ manual). Diffs live signals vs snapshot. |
| [`scripts/check-webmcp-upstream.mjs`](../scripts/check-webmcp-upstream.mjs) | Fetches Chrome Status, latest `webmachinelearning/webmcp` commit, Chrome blog entries that mention WebMCP. |
| [`docs/webmcp-upstream-snapshot.json`](webmcp-upstream-snapshot.json) | Last known-good signal set. Advanced on `main` when drift fires so the next run only alerts on *new* drift. |

```bash
npm run check:webmcp-upstream          # exit 1 if drifted
node scripts/check-webmcp-upstream.mjs --write
```

**Good for:** shipping / OT milestone moves, new Intent threads on Chrome Status, new spec commits, Chrome blog posts titled with WebMCP.

**Not a full API diff:** it does not parse Chromium IDL, `webmcp-types` npm releases (Dependabot covers those), or blink-dev thread bodies. A typo-only spec commit still opens an issue — treat that as a cheap nudge to skim the commit, not as proof the adapter must change.

After review, update this file and close the issue.

## Entry template

Copy for each new absorbed change:

```markdown
### YYYY-MM — Short title

| | |
|--|--|
| **Signal** | Spec PR / Chrome build / blog / Chrome Status field |
| **Risk to apps** | What breaks if ignored |
| **In this library** | Files / helpers that absorb it |
| **App action** | None / bump package / call helper X |
| **Status** | Absorbed · Partial · Watching · N/A for register path |
```

## Absorbed changes

### 2025-11 — `waitForToolsUntil` (Chrome 160+ / `webmcp-types` ≥ 0.2.1)

| | |
|--|--|
| **Signal** | ModelContext gains `waitForToolsUntil(promise)` so agents wait while tools still register |
| **Risk to apps** | Agent snapshots an incomplete tool list mid-`registerTool` |
| **In this library** | `WebMcp.waitForToolsUntil`; `WebMcpTool` opens a gate around each `registerTool` and releases on settle / failure. No-op on older browsers. |
| **App action** | None for normal `WebMcpTool` use |
| **Status** | Absorbed |

### 2025-10 — `Tool.inputSchema` string vs object (W3C [PR #241](https://github.com/webmachinelearning/webmcp/pull/241))

| | |
|--|--|
| **Signal** | `getTools()` briefly returned a JS object instead of a stringified JSON schema (Chrome 154.0.8014.0); temporarily reverted; types package now `object \| null` |
| **Risk to apps** | Code that `JSON.parse`s `tool.inputSchema` breaks when the object form ships again |
| **In this library** | Register path always passes an object. Readers use `WebMcp.resolveInputSchema(...)`. |
| **App action** | Use `resolveInputSchema` if you read schemas back from `getTools()` |
| **Status** | Absorbed (register) · Helper for read path |

```ts
const [tool] = await WebMcp.getTools();
const schema = WebMcp.resolveInputSchema(tool?.inputSchema);
```

### 2025-10 — `outputSchema` + annotation hints

| | |
|--|--|
| **Signal** | Spec / types expose `outputSchema`, `consequentialHint`, `debuggingHint` (alongside older hints) |
| **Risk to apps** | Missing typed properties if apps talk to `document.modelContext` directly |
| **In this library** | `WebMcpTool` properties forward into the register dictionary; QUnit covers `outputSchema` |
| **App action** | Optional — set properties when useful |
| **Status** | Absorbed |

### 2025-09 — Execute `AbortSignal` vs registration `AbortSignal`

| | |
|--|--|
| **Signal** | From Chrome 153.0.8009.0, aborting registration does **not** cancel in-flight `execute` runs |
| **Risk to apps** | Long `fetch` / OData calls keep running after the tool Element is destroyed |
| **In this library** | Two signals documented; `execute` wrapper forwards the **execution** signal |
| **App action** | Forward `{ signal }` into `fetch` / long work inside `execute` |
| **Status** | Absorbed (wiring) · App must forward signal |

## Related docs

- UI5 version matrix and Joule note: [upstream.md](upstream.md)
- Lifecycle and schema helpers: [usage.md](usage.md)
