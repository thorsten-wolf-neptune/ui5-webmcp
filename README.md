# ui5-webmcp

<p align="center">
  <a href="https://github.com/thorsten-wolf-neptune/ui5-webmcp/actions/workflows/ci.yml"><img src="https://github.com/thorsten-wolf-neptune/ui5-webmcp/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/node-%3E%3D24.11.1-339933?logo=nodedotjs&logoColor=white" alt="Node.js >= 24.11.1" /></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-%E2%89%A51.71-0a6ed1?logo=sap&logoColor=white" alt="OpenUI5 >= 1.71" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-6.x-3178C6?logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <br />
  <a href="https://conventionalcommits.org/"><img src="https://img.shields.io/badge/Conventional%20Commits-1.0.0-FE5196?logo=conventionalcommits&logoColor=white" alt="Conventional Commits" /></a>
  <a href="https://semantic-release.gitbook.io/"><img src="https://img.shields.io/badge/semantic--release-configured-e10079?logo=semantic-release&logoColor=white" alt="semantic-release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="MIT license" /></a>
</p>

OpenUI5 TypeScript library that brings [WebMCP](https://developer.chrome.com/docs/ai/webmcp) (`document.modelContext`) to UI5 as a non-visual **`WebMcpTool`** Element.

**npm package:** `ui5-webmcp` · **UI5 library id:** `ui5.webmcp` (folders `src/ui5/webmcp/`) — two different schemas on purpose.

> **Community project.** Not affiliated with, endorsed by, or sponsored by SAP SE or the OpenUI5 team. [OpenUI5](https://openui5.org/) is a trademark of SAP. See [OpenUI5 brand guidelines](https://openui5.org/guidelines.html).

WebMCP lets a page register JavaScript tools that browser / in-page AI agents can call — without DOM actuation and without a backend MCP server. This library’s job is the **bridge**: UI5 Element lifecycle ↔ WebMCP tools, across a wide UI5 version matrix (not only the latest FES).

### Two independent requirements

| Requirement | Why it matters |
|-------------|----------------|
| **UI5 runtime** ≥ **1.71** (see matrix below) | Library bootstrap + Element APIs |
| **Browser** with WebMCP (`document.modelContext`) | Tool registration / agent calls |

Old UI5 + old browser still cannot AI-ify. A capable Chrome with an older FES **can** — that combo is common on-prem, which is why multi-version UI5 support is a product feature.

### UI5 version matrix

| OpenUI5 / SAPUI5 | CI | Bootstrap path |
|------------------|----|----------------|
| **1.71** | QUnit job | Legacy `Core.initLibrary` + `Element.registry` |
| **1.108** | QUnit job | Legacy |
| **1.120** | QUnit job | Modern `Lib.init({ apiVersion: 2 })` + `ElementRegistry` |
| **current** (dev pin in `ui5.yaml`, e.g. 1.148+) | QUnit job + local default | Modern only |

Advertise floor: **≥ 1.71** (lowest LTS we test). Soft-fail / document-only for untested minors between matrix points. Local default and lint stay on **current** UI5.

## Install

Published to **[npmjs.com](https://www.npmjs.com/package/ui5-webmcp)** as `ui5-webmcp` (public registry — no auth). This package has **no** install lifecycle scripts; `ignore-scripts=true` is safe for consumers.

```bash
# stable
npm i ui5-webmcp@latest

# pre-release (next stream)
npm i ui5-webmcp@next
```

Requires **Node.js >= 24.11.1** for library development. `npm ci` ignores scripts by default (see [SECURITY.md](SECURITY.md)); use `npm ci --ignore-scripts=false` when you need Puppeteer / UI5 tooling scripts for local tests.

## How UI5 lifecycle bridges to WebMCP

There is **no** separate destroy-detection API. Cleanup is UI5 Element teardown + WebMCP’s `AbortSignal` on `registerTool`.

```mermaid
sequenceDiagram
  participant App
  participant List as sap.m.List
  participant Tool as WebMcpTool
  participant MC as document.modelContext

  App->>List: addDependent(tool)
  Tool->>Tool: init → _scheduleSync
  Tool->>MC: registerTool(tool, { signal })
  Note over Tool,MC: AbortController kept on WebMcpTool

  App->>MC: agent / inspector invokes tool
  MC->>Tool: execute(input, { signal })
  Tool->>Tool: _invokeExecute → your execute fn

  App->>List: list.destroy()
  Note over List,Tool: UI5 destroys dependents
  List->>Tool: exit()
  Tool->>Tool: _unregister() → abort()
  Note over MC: signal aborted → tool removed
```

| Step | What happens |
|------|----------------|
| **Attach** | Put `WebMcpTool` on a control via `addDependent(tool)` or XML `<dependents>` — that is the **only** lifecycle hook. |
| **Register** | `init` → `_scheduleSync` → `document.modelContext.registerTool(tool, { signal })`. The tool keeps an `AbortController`; `signal` is that controller’s signal. |
| **Invoke** | Chrome / inspector calls the registered `execute(input, { signal })` → `_invokeExecute` → your `execute` property. Forward `signal` to `fetch()` / long work so user/agent cancel can stop it. |
| **Destroy host** | `list.destroy()` (or any parent) destroys **dependents** → each `WebMcpTool.exit()` runs. |
| **Unregister** | `exit()` → `_unregister()` → `abortController.abort()`. WebMCP drops the tool when that **registration** signal aborts. No `unregisterTool` call. From Chrome 153.0.8009.0, unregistering **does not** cancel in-flight executions. |

Pinpoints in `WebMcpTool.ts`:

- register: `modelContext.registerTool(tool, { signal: controller.signal })`
- teardown hook: `exit()` → `_unregister()` → `abort()`
- feature detect: `document.modelContext?.registerTool` (`WebMcp.isSupported()`)

If the tool is **not** a dependent (manual demo), destroying the List does nothing to WebMCP — you must `abort()` yourself.

Registration abort and execution abort are **different** signals. Chrome 153.0.8009.0+ always calls `execute(inputObject, { signal })` so tools can stop `fetch()` and other async work when the user or agent cancels. One-argument `execute` handlers still work.

```ts
execute: async ({ url }, { signal }) => {
  const response = await fetch(url, { signal });
  return response.text();
}
```

## Abstraction layer

This library is a **UI5 lifecycle adapter** over the browser WebMCP API — not a full protocol hide. That is intentional: stay thin, absorb Chrome/W3C churn in one place, and let apps focus on business logic.

**Recommended app path:** declare a `WebMcpTool` on a control’s `dependents`, set properties, implement `execute`. You do **not** call `registerTool`, manage `AbortController`s for registration, or wire the browser’s execute callback yourself.

```mermaid
flowchart TB
  subgraph app["Your app (recommended)"]
    WT["WebMcpTool Element<br/>name · description · inputSchema · execute"]
    EX["execute(input)<br/>or execute(input, { signal })"]
    WT --> EX
  end

  subgraph lib["ui5.webmcp — centralized today"]
    SYNC["_syncRegistration<br/>build tool · registerTool · retry"]
    INV["_invokeExecute<br/>forward input + execution signal · events"]
    SF["WebMcp.schemaFromFields<br/>UI5 controls → JSON Schema"]
    WT --> SYNC
    WT --> INV
    SF -.-> WT
  end

  subgraph browser["Browser WebMCP (document.modelContext)"]
    RT["registerTool(tool, { signal })"]
    EXCB["execute(input, { signal })"]
    GT["getTools · executeTool"]
    SYNC --> RT
    INV --> EXCB
  end

  subgraph direct["Direct protocol (playgrounds / advanced)"]
    PG["TodoPlayground · demos<br/>getTools · executeTool"]
    PG --> GT
  end

  style app fill:#e8f4fc,stroke:#0078ea
  style lib fill:#f0f7ff,stroke:#0060d1
  style browser fill:#fff8e8,stroke:#c9a000
  style direct fill:#f5f5f5,stroke:#888,stroke-dasharray: 5 5
```

### What the library abstracts for you

| Concern | Handled in | Your code |
|---------|------------|-----------|
| **Register / unregister** | `WebMcpTool._syncRegistration`, `_unregister` | `addDependent(tool)` or XML `<dependents>` — no manual `AbortController` |
| **Tool dictionary** | Element maps properties → `ModelContextTool` | `name`, `title`, `description`, `inputSchema`, hints |
| **Execute wiring** | Wrapper calls your `execute` with browser args | `(input)` or `(input, { signal })`; one-arg handlers stay valid when Chrome adds execution options |
| **Property coalescing** | Microtask batch before `registerTool` | Set several properties in constructor/XML without duplicate registers |
| **Feature detect** | `WebMcp.isSupported()` | One call instead of probing `document.modelContext` |
| **UI5 ↔ schema** | `WebMcp.schemaFromFields` / `valuesFromFields` / `applyValuesToFields` | Named controls → `inputSchema` and round-trip values |

When the imperative API changes (e.g. Chrome 153+ always passing `{ signal }` to `execute`), apps using only `execute(input)` keep working; the adapter in `WebMcpTool.ts` is updated once.

### What still follows the protocol (by design)

| Area | Why it is visible | Practical impact |
|------|-------------------|------------------|
| **Property names** | Thin 1:1 map to WebMCP (`inputSchema`, `readOnlyHint`, `exposedTo`, …) | New IDL fields may need new Element properties |
| **Cancellation in long work** | Execution `signal` must reach `fetch()` etc. | Async tools opt in: `execute(input, { signal })` |
| **Discovery / manual invoke** | `WebMcp.getTools()`, playgrounds’ `executeTool` | Debugging and demos; not wrapped by `WebMcpTool` |
| **Types** | [`webmcp-types`](https://www.npmjs.com/package/webmcp-types) (keep **latest**) + ambient `WebMCP.*` | Daily Dependabot; this package *is* the WebMCP compatibility surface |

### Two different `AbortSignal`s

| Signal | Passed via | Purpose |
|--------|------------|---------|
| **Registration** | `registerTool(..., { signal })` on the Element’s internal controller | Unregister the tool when the UI5 Element is destroyed or disabled |
| **Execution** | Second argument to `execute(input, { signal })` | Cancel an in-flight tool run when the user or agent stops the request |

From Chrome 153.0.8009.0, unregistering a tool **does not** cancel executions already in progress — another reason to forward the **execution** `signal` inside async handlers.

### Verdict for app authors

| Question | Answer |
|----------|--------|
| Can I register tools with `WebMcpTool` only? | **Yes** — preferred production path |
| Is lifecycle centralized? | **Yes** — destroy host control → dependents `exit()` → unregister |
| Will execute signature changes mostly stay in the library? | **Yes** — wrapper + optional second argument |
| Is the whole WebMCP protocol hidden? | **No** — thin adapter, not an opaque SDK |
| Manual `document.modelContext.registerTool`? | Playground **A** only; use the library for real UI5 apps |

## Screenshots

### Calling tools (playground + Model Context Tool Inspector)

![Library demo B with registered tools beside the WebMCP inspector calling add_item / list_items / remove_item](docs/screenshots/calling_tools.png)

Demo **B** with `add_item`, `list_items`, and `remove_item` registered. The [Model Context Tool Inspector](https://chromewebstore.google.com/detail/webmcp-model-context-tool/gbpdfapgefenggkahomfgkhfehlcenpd) lists the same tools and drives them via natural language (Gemini); the activity feed shows structured JSON results.

### Destroy related UI5 control → tools unregister

![After Destroy todo list — no tools in the page or inspector; activity shows Unregistered](docs/screenshots/destroying_related_ui5control.png)

**Destroy todo list** destroys `WebMcpTool` dependents → `AbortSignal` → tools disappear from `getTools()` and from the inspector. Recreate remounts them.

## Prerequisites (try the demos with an agent)

You can exercise tools with the in-page **Try call …** buttons without an agent. For natural-language agent testing you need Chrome’s WebMCP preview **and** the inspector extension.

### 1. Enable WebMCP in Chrome

1. Use a Chrome build that exposes the flag (Chrome 146+ / Beta / Canary as needed — see [Chrome WebMCP docs](https://developer.chrome.com/docs/ai/webmcp)).
2. Open [`chrome://flags/#enable-webmcp-testing`](chrome://flags/#enable-webmcp-testing).
3. Set **WebMCP for testing** to **Enabled**, then **Relaunch**.

`document.modelContext` is a secure-context API (`https` or `http://localhost`).

### 2. Install the Model Context Tool Inspector

Install Google’s **[WebMCP / Model Context Tool Inspector](https://chromewebstore.google.com/detail/webmcp-model-context-tool/gbpdfapgefenggkahomfgkhfehlcenpd)** from the Chrome Web Store (linked from the [Chrome WebMCP docs](https://developer.chrome.com/docs/ai/webmcp#imitate-agent-chat-with-the-inspector-extension)).

With it you can:

- list tools registered on the page
- call tools manually with JSON input
- chat in natural language so Gemini picks and invokes tools

### 3. Gemini API key (for inspector chat)

Natural-language prompts in the inspector are sent to Gemini (default model noted in Chrome’s docs, e.g. `gemini-3-flash-preview`).

1. Create a key in **[Google AI Studio](https://aistudio.google.com/apikey)**.
2. Open the inspector on a playground page → set / paste the **Gemini API key** when prompted.
3. Try a prompt like: *Add a todo called “ship WebMCP demo”*, then *List my todos*.

Without a key you can still use **manual execute** in the inspector and the playground **Try call …** buttons.

## Install

```bash
npm install ui5-webmcp
```

Load the library (`ui5.webmcp`) like any other OpenUI5 lib. Hard dependency is **`sap.ui.core` only**; demos also load `sap.m`. `WebMcp.schemaFromFields` duck-types `sap.m` controls — declare `sap.m` in your app when using those helpers.

Requires a browser with WebMCP enabled (Chrome flag / origin trial) **in addition to** a supported UI5 runtime. For TypeScript, add [`webmcp-types`](https://www.npmjs.com/package/webmcp-types) to your project (`types` in `tsconfig`) so `document.modelContext` is typed from the official W3C package.

## Quick start (library)

```ts
import List from "sap/m/List";
import WebMcpTool from "ui5/webmcp/WebMcpTool";

const list = new List("todoList", { /* ... */ });

list.addDependent(
  new WebMcpTool({
    name: "add_item",
    description: "Add an item to the todo list",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string" } },
      required: ["text"],
    },
    execute: async ({ text }) => {
      // mutate UI5 controls / models
      return { ok: true, action: "add", text };
    },
  })
);
```

Destroying the host control (or the tool Element) aborts registration via `AbortSignal`.

### Tool UX: visible shared state (best practice)

WebMCP is designed for **cooperative, in-browser** work: user + page + agent share one UI. Official positioning (Chrome docs / W3C explainer) is **not** “silent headless API” and **not** “agent clicks the DOM.”

| Approach | What it is | Fit for WebMCP? |
|----------|------------|-----------------|
| **Shared app logic → update UI** | Tool calls the same model/controller path humans use; list/form/cart refresh so the user *sees* the result | **Preferred** — reliability of an API path + human trust |
| **Silent low-level only** | Mutate storage/API with no UI sync | Avoid — breaks shared context; Chrome explicitly asks to **update the interface after tools complete** |
| **DOM / click replay** | Fake typing, fire press events, drive controls like a bot | Usually avoid — WebMCP exists to *replace* brittle actuation; use only if you have no shared logic layer yet |

Chrome’s [WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices): *“Update the interface state after functions are completed.”* The overview states tools should execute **visibly** so users trust what happened. The [W3C WebMCP repo](https://github.com/webmachinelearning/webmcp) frames pages as collaborative surfaces, not headless MCP servers (use classic MCP for that).

Practical pattern for UI5:

```ts
execute: async (input) => {
  // 1) Same business path as the Add button / OData call
  const result = await Controllers.saveTodo(input);
  // 2) Ensure the bound model / controls reflect it (user sees the change)
  oModel.refresh(true); // or setProperty / fire binding update
  return result; // structured JSON for the agent
}
```

Use `WebMcp.applyValuesToFields` when the tool’s job is to **fill** a form the user can review; use direct model updates when the tool **completes** an action (add/remove) but still refresh the visible list. For irreversible actions, prefer browser/`requestUserInteraction` confirmation (Chrome security guidance).

#### Where to learn more

- [Chrome WebMCP overview](https://developer.chrome.com/docs/ai/webmcp) — visible tools, shared context, no headless
- [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices) — naming, schemas, UI sync, reliability
- [Chrome WebMCP security guidance](https://developer.chrome.com/docs/ai/webmcp/security) — consent / sensitive tools
- [W3C WebMCP GitHub](https://github.com/webmachinelearning/webmcp) — explainer, issues, CG discussion
- [GoogleChrome/modern-web-guidance — agentic JS tools](https://github.com/GoogleChrome/modern-web-guidance/tree/main/skills/modern-web-guidance/guides/webmcp)
- Talk: [Don’t let AI agents push your buttons — use WebMCP](https://www.youtube.com/watch?v=p1l8nkQAoUw) (agent paths vs UI actuation)

### Guiding the LLM (enums, examples, instructions)

WebMCP has **no separate “instructions” field**. Agents mainly see:

| Surface | Use it for |
|---------|------------|
| `description` / `title` | When to call the tool, constraints, side effects |
| `inputSchema` | **How** to call it — JSON Schema (`description`, `enum`, `const`, `examples`, `default`, `pattern`, …) |
| `annotations` | Behavioural hints only (`readOnlyHint`, `untrustedContentHint`) — not invocation docs |

Example with enum + examples:

```ts
inputSchema: {
  type: "object",
  properties: {
    priority: {
      type: "string",
      description: "Urgency of the todo",
      enum: ["low", "normal", "high"],
      default: "normal",
      examples: ["high"],
    },
    text: {
      type: "string",
      description: "Short one-line todo text; do not wrap in quotes",
      minLength: 1,
      examples: ["Buy milk"],
    },
  },
  required: ["text"],
  additionalProperties: false,
} satisfies JsonSchema
```

`JsonSchema` is an ambient helper in this library for richer IntelliSense on schemas (the official [`webmcp-types`](https://www.npmjs.com/package/webmcp-types) package types `inputSchema` as `object`). DOM API shapes (`document.modelContext`, `WebMCP.ModelContextTool`, …) come from **`webmcp-types`** — Dependabot can bump that package when the W3C types change.

### Schema from UI5 controls (library +1)

Instead of hand-writing JSON Schema, map named `sap.m` controls and let the library derive `inputSchema` — plus read/write values for agent fill or “submit current form” tools:

```ts
import WebMcp from "ui5/webmcp/WebMcp";
import WebMcpTool from "ui5/webmcp/WebMcpTool";

const fields = { text: oInput, urgent: oCheckBox, priority: oSelect };

const tool = new WebMcpTool({
  name: "save_todo",
  description: "Save the todo form into the list",
  inputSchema: WebMcp.schemaFromFields(fields),
  execute: async (input) => {
    WebMcp.applyValuesToFields(fields, input); // agent args → UI
    // or: const current = WebMcp.valuesFromFields(fields);
    return { ok: true };
  },
});
form.addDependent(tool);
```

Supported v1 controls: Input, TextArea, CheckBox, Switch, Select, ComboBox, MultiComboBox, RadioButtonGroup, DatePicker, DateTimePicker, TimePicker, StepInput, Slider. Schema property names are the **map keys**. Required is inferred from `Input.required` (override with `{ required: [...] }`).

Field **descriptions** prefer `ariaLabelledBy` Label text (stable UI5 a11y association), then tooltip / placeholder / control text. We deliberately do **not** scrape DOM `aria-*`, `ariaDescribedBy` (help/errors), or `getAccessibilityInfo()` (often includes the current value) — those hurt more than they help for tool schemas.

### XML view

Declare tool metadata in `<dependents>`; wire `execute` / `inputSchema` in the controller:

```xml
<List id="todoList">
  <dependents>
    <webmcp:WebMcpTool
      id="addItemTool"
      name="add_item"
      description="Add an item to the todo list"
      xmlns:webmcp="ui5.webmcp" />
  </dependents>
</List>
```

```ts
this.byId("addItemTool").setExecute(async ({ text }) => { /* ... */ });
```

## Debugging tool calls

Set `debug: true` on `WebMcpTool` to emit `sap/base/Log` messages (browser console filter: `ui5.webmcp.WebMcpTool`) for register / execute / unregister.

```ts
new WebMcpTool({
  debug: true,
  name: "add_item",
  // ...
});
```

Playgrounds also show a live **Tool activity** feed and **Try call …** buttons that invoke `document.modelContext.executeTool` so you can see interactions without the Chrome inspector.

Events you can attach yourself: `registered`, `unregistered`, `executed`, `executeFailed`.

### Error handling

Yes — several layers:

| Layer | Behavior |
|-------|----------|
| **`execute` throws / rejects** | Error propagates to the browser/agent; `WebMcpTool` fires `executeFailed` with `{ input, error }`. Successful path fires `executed` with `{ input, result }`. |
| **Structured error payload** | You may also *return* an object the agent can read (e.g. `{ ok: false, error: "…" }` or MCP-style `{ content, isError: true }`). Prefer throwing for hard failures; return structured errors when the agent should keep conversing. |
| **Register failures** | Logged when `debug: true`; duplicate-name races retry once. Unsupported browser → skip register (warning). |
| **User consent (Chrome)** | Sensitive flows can use `requestUserInteraction` on the client passed into `execute` (Chrome / draft surface). Not wrapped by this library yet. |

## Horizon (beyond “call a tool”)

Today WebMCP is **tools-first** (imperative `registerTool` + declarative HTML forms). Spec authors intentionally left room for MCP-like **resources / prompts** later as separate APIs; `provideContext` was removed. Near-term Chrome surface also includes origin trial → stable shipping, Gemini-in-Chrome as a consumer, and human-in-the-loop confirmation / `requestUserInteraction`. Watch [Chrome Status](https://chromestatus.com/feature/5117755740913664) and the [W3C WebMCP repo](https://github.com/webmachinelearning/webmcp).

### Chrome 154 — `Tool.inputSchema` (object form delayed)

[W3C PR #241](https://github.com/webmachinelearning/webmcp/pull/241) changes `getTools()` so `inputSchema` is a **JavaScript object** (deep copy) instead of a stringified JSON schema (`DOMString`). That shipped briefly in **Chrome 154.0.8014.0**, then was **temporarily reverted** by the Chrome WebMCP team; current builds again return a string until the change re-ships. Official [`webmcp-types`](https://www.npmjs.com/package/webmcp-types) ≥ 0.2 types the field as `object | null`.

| Path | Impact on this library |
|------|------------------------|
| **Register** (`WebMcpTool` / `registerTool`) | None — always passes an object |
| **Playgrounds** | None — they only list tool **names** from `getTools()` |
| **Apps that read `tool.inputSchema`** | Always use `WebMcp.resolveInputSchema(tool.inputSchema)` — works for today’s `DOMString` and for the object form when it returns |

```ts
const [tool] = await WebMcp.getTools();
const schema = WebMcp.resolveInputSchema(tool?.inputSchema);
// schema is always object | undefined (string or object from the browser)
```

`executeTool(tool, inputObject)` takes an **object** input (`webmcp-types` ≥ 0.2 / [issue #243](https://github.com/webmachinelearning/webmcp/issues/243)). Playgrounds pass the object directly.

### Upstream watch (GitHub Action)

Google has **no dedicated WebMCP RSS**. Useful public signals:

- [Chrome Status — WebMCP](https://chromestatus.com/feature/5117755740913664) (+ [JSON API](https://chromestatus.com/api/v0/features/5117755740913664))
- [blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev) Intent threads (linked from Chrome Status)
- [Chrome Developers blog Atom feed](https://developer.chrome.com/static/blog/feed.xml) (filter “WebMCP”)
- [webmachinelearning/webmcp](https://github.com/webmachinelearning/webmcp) (spec)

This repo runs **`.github/workflows/webmcp-upstream.yml`** weekly (and on demand). On drift it **opens a GitHub Issue** (label `webmcp-upstream`) with a before/after summary, then advances `docs/webmcp-upstream-snapshot.json` on `main` so the next run only fires on new changes. Watch issues (or that label) for notifications.

```bash
node scripts/check-webmcp-upstream.mjs                      # exit 1 if drifted
node scripts/check-webmcp-upstream.mjs --write               # refresh snapshot
node scripts/check-webmcp-upstream.mjs --report /tmp/r.md   # Markdown issue body
```

## Manual WebMCP (no library)

```ts
const ac = new AbortController();
await document.modelContext?.registerTool(
  {
    name: "add_item",
    description: "Add an item to the todo list",
    inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
    execute: async ({ text }) => ({ ok: true, action: "add", text }),
  },
  { signal: ac.signal }
);
// onExit / beforeunload:
ac.abort();
```

## When to use which

| | Manual API | `WebMcpTool` library |
|--|------------|----------------------|
| Dependency | None | `ui5.webmcp` |
| Cleanup | You `abort()` | Element `exit` / Control dependents |
| XML metadata | No | Yes |
| Bindable `enabled` | DIY | Built-in |
| Schema from controls | DIY | `WebMcp.schemaFromFields` |

Use **manual** for exploration; use the **library** when tools should live next to controls, share lifecycle, or appear in XML views.

## Playgrounds

```bash
npm start
```

Opens the comparison index at  
`/test-resources/ui5/webmcp/index.html`.

| Demo | What to try |
|------|-------------|
| A Manual | Destroy list → tools **stay**; then **Abort tools (manual)** |
| B Library TS | Destroy list → tools **unregister**; Recreate remounts |
| C Library MVC | Same as B (reload to recreate) |

Suggested walkthrough with the inspector: open **B**, confirm three tools, destroy the list and refresh tools in the inspector, recreate, then ask Gemini to add and list todos.

## API surface

- **`WebMcpTool`** (`sap.ui.core.Element`) — properties `name`, `title`, `description`, `inputSchema` (`JsonSchema`), `execute(input, { signal }?)`, annotation hints, `exposedTo`, `enabled`; events `registered`, `unregistered`, `executed`, `executeFailed`. Lifecycle comes from Control **`dependents`** (`addDependent` / XML `<dependents>`), not a separate targets association.
- **`WebMcp`** — `isSupported()`, `getModelContext()`, `getTools()`, **`resolveInputSchema()`**, **`schemaFromFields()`**, **`valuesFromFields()`**, **`applyValuesToFields()`**
- **`JsonSchema`** (ambient helper) — IntelliSense for tool `inputSchema` keywords; official API types from peer/devDep [`webmcp-types`](https://www.npmjs.com/package/webmcp-types)

## Scripts

| Script | Purpose |
|--------|---------|
| `npm start` | Serve playgrounds |
| `npm run build` | UI5 library build → `dist/` |
| `npm run ts-typecheck` | `tsc --noEmit` |
| `npm run lint:all` | ESLint + UI5 linter |
| `npm run test:ui5` | QUnit via ui5-test-runner |
| `npm run check:webmcp-upstream` | Diff Chrome Status / spec / blog vs snapshot |

See [COMMITS.md](COMMITS.md) for the commit / version contract and [RELEASE.md](RELEASE.md) for branch streams, Dependabot, secrets, and GitHub Environments.

## Releases

| Branch | Dist-tag | Meaning |
|--------|----------|---------|
| `main` | `latest` | Stable |
| `next` | `next` | Pre-release |

semantic-release writes `CHANGELOG.md`, publishes to the public npm registry via **OIDC trusted publishing**, and creates a GitHub Release. Day-to-day work and Dependabot land on `next`; promote via PR to `main`. See [RELEASE.md](RELEASE.md).

## Security

Supply-chain defaults (ignore-scripts, OIDC publish, Dependabot, narrow `files`) are documented in [SECURITY.md](SECURITY.md). Report vulnerabilities via a private GitHub security advisory.

## Notice

`ui5-webmcp` is an independent community library. SAP, SAPUI5, OpenUI5, and Joule are trademarks of SAP SE (or affiliates). This project is **not** an official SAP or OpenUI5 product. Prefer the [official OpenUI5 logo assets](https://openui5.org/guidelines.html) unchanged if you need the OpenUI5 mark; do not remix SAP brand artwork into third-party logos.

## Related: SAP Joule

WebMCP and [SAP Joule frontend actions](https://help.sap.com/) solve a similar *business* idea (“expose app capabilities to an AI”) but are **not the same stack**:

| | WebMCP (`WebMcpTool`) | Joule frontend actions |
|--|----------------------|-------------------------|
| Consumer | Browser / extension agents via `document.modelContext` | SAP Joule chat |
| Stack | OpenUI5 or SAPUI5 | Convenient path = SAPUI5 ≥ 1.151 (`sap.ui.joule.frontend`); **not** in OpenUI5 |
| Lifetime | Register with Element lifecycle + `AbortSignal` | Callback returns actions **per prompt**; often needs Joule cloud YAML |

**This library does not auto-register with Joule.** Apps that want both can share the same `execute` business logic and wire Joule separately. A dedicated Joule bridge package is out of scope for v1.

## Roadmap

- OPA coverage for XML `<dependents>`
- `strictNullChecks: true`
- Raise UI5 floor only with evidence (e.g. if 1.71 tooling proves broken)

## References

- [webmcp-types (official TS)](https://www.npmjs.com/package/webmcp-types)
- [Chrome WebMCP docs](https://developer.chrome.com/docs/ai/webmcp)
- [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices)
- [Chrome WebMCP security](https://developer.chrome.com/docs/ai/webmcp/security)
- [Chrome Status — WebMCP](https://chromestatus.com/feature/5117755740913664)
- [W3C WebMCP issue #48 — execution AbortSignal](https://github.com/webmachinelearning/webmcp/issues/48)
- [W3C WebMCP PR #247 — spec execute(input, { signal })](https://github.com/webmachinelearning/webmcp/pull/247)
- [Model Context Tool Inspector (Chrome Web Store)](https://chromewebstore.google.com/detail/webmcp-model-context-tool/gbpdfapgefenggkahomfgkhfehlcenpd)
- [Google AI Studio — API keys](https://aistudio.google.com/apikey)
- [W3C WebMCP draft](https://webmachinelearning.github.io/webmcp/)
- [W3C WebMCP GitHub](https://github.com/webmachinelearning/webmcp)
- [GoogleChrome modern-web-guidance (WebMCP)](https://github.com/GoogleChrome/modern-web-guidance/tree/main/skills/modern-web-guidance/guides/webmcp)
- [Talk: Don’t let AI agents push your buttons](https://www.youtube.com/watch?v=p1l8nkQAoUw)
- [WebMCP vs MCP (conceptual)](https://dev.to/n_asuy/ai-agents-dont-need-to-touch-the-ui-webmcp-is-the-third-way-4fhp)
