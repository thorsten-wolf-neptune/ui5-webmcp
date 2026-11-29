<p align="center">
  <img src="docs/assets/ui5-webmcp-logo.png" alt="ui5-webmcp" width="280" />
</p>

<h1 align="center">ui5-webmcp</h1>

<p align="center">
  <a href="https://github.com/thorsten-wolf-neptune/ui5-webmcp/actions/workflows/ci.yml"><img src="https://github.com/thorsten-wolf-neptune/ui5-webmcp/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/node-%3E%3D24.11.1-339933?logo=nodedotjs&logoColor=white" alt="Node.js >= 24.11.1" /></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-%E2%89%A51.71-0a6ed1?logo=sap&logoColor=white" alt="OpenUI5 >= 1.71" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="MIT license" /></a>
</p>

> This is an **open-source, community-driven project**, maintained outside SAP’s standard support model. You are welcome to use it, report issues, and contribute.

OpenUI5 TypeScript library that brings [WebMCP](https://developer.chrome.com/docs/ai/webmcp) (`document.modelContext`) to UI5 as a non-visual **`WebMcpTool`** Element.

**npm:** `ui5-webmcp` · **UI5 library id:** `ui5.webmcp`

WebMCP lets a page register JavaScript tools that browser agents can call. No DOM click automation. No backend MCP server. This library bridges UI5 Element lifetime to those tools. CI tests that bridge on every major SAP Fiori front-end server UI5 line from **1.71** (FES 6.0) through **1.136** (FES 2025), plus the current cloud LTS (**1.148**).

## Why use this

WebMCP is a W3C Community Group draft. Editors include people from Google and Microsoft. Chrome and Microsoft Edge already run origin trials. Browser agents will call page tools; SAPUI5 / OpenUI5 applications need a place to put those tools that fits how Fiori apps are built.

Not a replacement for SAP Joule. Not a new framework. A small OpenUI5 library: `WebMcpTool` as a non-visual Element, optional `dependents` wiring, helpers for JSON Schema from `sap.m` fields.

| Benefit | Detail |
|---------|--------|
| **Runs without WebMCP** | If `document.modelContext` is missing, registration is skipped. The application keeps working. Tools appear when the browser supports them. |
| **Absorbs API change in one place** | The WebMCP surface still moves (`execute` cancellation, `outputSchema`, `waitForToolsUntil`, schema shapes). Application code uses `WebMcpTool`; browser / W3C updates can land in this package instead of every controller. Property names stay close to WebMCP on purpose — an adapter, not a full protocol hide. What changed and how we handled it: [docs/webmcp-changes.md](docs/webmcp-changes.md). |
| **Fits UI5 control lifetime (optional)** | Attach with `addDependent` or XML `<dependents>`. Destroy the parent control and the tool unregisters via `AbortSignal`. You can also create the Element without a parent, or call `document.modelContext` yourself. Lifecycle integration is recommended for productive apps; it is not mandatory. |
| **SAPUI5 / OpenUI5 from 1.71** | QUnit in CI on every major SAP Fiori front-end server UI5 line: **1.71** (FES 6.0), **1.84** (FES 2020), **1.96** (FES 2021), **1.108** (FES 2022), **1.120** (FES 2023), **1.136** (FES 2025), and **1.148** (cloud LTS). Same package for current cloud LTS and older on-premise SAP Fiori launchpad systems. |
| **Works in freestyle and Fiori elements** | Same `WebMcpTool` Element. In SAP Fiori elements, register from a controller extension, custom section, or the Component — next to the edit flows you already own. No auto-generation from OData / CDS annotations; you declare the tools. |
| **Schema from UI5 fields** | `WebMcp.schemaFromFields`, `valuesFromFields`, and `applyValuesToFields` build and round-trip JSON Schema from named `sap.m` controls (Input, Select, CheckBox, and others). |
| **UI5 Element surface** | Bindable `enabled`, annotation hints, `inputSchema` / `outputSchema`, `debug` logging, events (`registered`, `executed`, `executeFailed`, …). Tools look like Elements in the application, not a detached browser script. |

You can start today. Without WebMCP in the browser the library skips registration and the app behaves as before. Declare tools next to the business logic you already maintain; when Chrome / Edge (or another agent host) exposes `document.modelContext`, those tools are already there. Waiting until every system is on the newest SAPUI5 *and* every browser ships WebMCP is the expensive path.

Examples: [docs/usage.md](docs/usage.md). Chrome / Edge setup: [docs/chrome-setup.md](docs/chrome-setup.md). Upstream API adaptations: [docs/webmcp-changes.md](docs/webmcp-changes.md).

## Install

```bash
npm i ui5-webmcp@latest   # stable
npm i ui5-webmcp@next     # pre-release
```

Prove a registry install resolves as UI5 library `ui5.webmcp`:

```bash
cd examples/npm-consumer && npm install && npm run prove
```

Public npm — no auth. No install lifecycle scripts (`ignore-scripts=true` is safe). The package includes a consumer `ui5.yaml`, so UI5 CLI resolves `ui5.webmcp` from `node_modules` like any other reuse library. Embed it in a standalone build with `builder.settings.includeDependency: [ui5.webmcp]`.

Hard dependency is **`sap.ui.core` only**; demos also load `sap.m`. For TypeScript, add [`webmcp-types`](https://www.npmjs.com/package/webmcp-types) (`^0.2.1`) to your project’s `types` / `typeRoots`.

Requires a **browser with WebMCP** enabled in addition to a supported UI5 runtime. See [docs/chrome-setup.md](docs/chrome-setup.md).

## Quick start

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
      // mutate UI5 controls / models — keep the UI in sync
      return { ok: true, action: "add", text };
    },
  })
);
```

Destroying the host control (or the tool Element) aborts registration via `AbortSignal`.

## API surface

| Export | Role |
|--------|------|
| **`WebMcpTool`** | Element properties: `name`, `title`, `description`, `inputSchema`, `outputSchema`, `execute`, annotation hints (`readOnlyHint`, `untrustedContentHint`, `consequentialHint`, `debuggingHint`), `exposedTo`, `enabled`, `debug`. Events: `registered`, `unregistered`, `executed`, `executeFailed`. Lifecycle via Control **`dependents`**. |
| **`WebMcp`** | `isSupported()`, `getModelContext()`, `getTools()`, `waitForToolsUntil()`, `resolveInputSchema()`, `schemaFromFields()`, `valuesFromFields()`, `applyValuesToFields()` |
| **`JsonSchema`** | Ambient helper for richer schema IntelliSense |

## Playgrounds

```bash
npm start
```

Opens `/test-resources/ui5/webmcp/index.html`.

| Demo | What to try |
|------|-------------|
| A Manual | Destroy list → tools **stay**; then **Abort tools (manual)** |
| B Library TS | Destroy list → tools **unregister**; Recreate remounts |
| C Library MVC | Same as B (reload to recreate) |

## Docs

| Doc | Contents |
|-----|----------|
| [docs/usage.md](docs/usage.md) | Lifecycle, Fiori elements, AbortSignals, schemas, XML, debugging |
| [docs/chrome-setup.md](docs/chrome-setup.md) | Chrome flag, inspector extension, Gemini key, screenshots |
| [docs/webmcp-changes.md](docs/webmcp-changes.md) | Upstream API changes absorbed + weekly watch |
| [docs/upstream.md](docs/upstream.md) | UI5 version matrix, horizon, Joule note |
| [COMMITS.md](COMMITS.md) | Conventional Commits / PR titles |
| [RELEASE.md](RELEASE.md) | `main` / `next`, OIDC publish, Environments |
| [SECURITY.md](SECURITY.md) | Supply-chain defaults, vulnerability reporting |

## Develop

Requires **Node.js ≥ 24.11.1**. `npm ci` ignores scripts by default; use `npm ci --ignore-scripts=false` for Puppeteer / UI5 tooling when running QUnit locally.

| Script | Purpose |
|--------|---------|
| `npm start` | Serve playgrounds |
| `npm run build` | UI5 library build → `dist/` |
| `npm run ts-typecheck` | `tsc --noEmit` |
| `npm run lint:all` | ESLint + UI5 linter |
| `npm run test:ui5` | QUnit via ui5-test-runner (dev pin) |
| `npm run test:ui5:matrix` | QUnit on every FES / cloud LTS line |
| `npm run check:webmcp-upstream` | Diff Chrome Status / spec / blog vs snapshot |

## Releases

| Branch | Dist-tag | Meaning |
|--------|----------|---------|
| `main` | `latest` | Stable |
| `next` | `next` | Pre-release |

semantic-release publishes via **OIDC trusted publishing** and creates a **GitHub Release** (release notes). Day-to-day work lands on `next`; promote via PR to `main`. Details: [RELEASE.md](RELEASE.md).
