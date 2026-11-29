# Upstream WebMCP notes

## UI5 version matrix

CI runs QUnit on every major SAP Fiori front-end server UI5 line from FES 6.0 through FES 2025, plus the current cloud long-term support version. Patches are the latest `@openui5/sap.ui.core` published on npm (OpenUI5 may trail the SAPUI5 CDN by a few patches).

| OpenUI5 / SAPUI5 | SAP Fiori front-end server | CI | Bootstrap path |
|------------------|----------------------------|----|----------------|
| **1.71** | FES 6.0 | QUnit | Legacy `Core.initLibrary` + `Element.registry` |
| **1.84** | FES 2020 | QUnit | Legacy |
| **1.96** | FES 2021 | QUnit | Legacy Element APIs / modern Test Starter |
| **1.108** | FES 2022 | QUnit | Legacy Element APIs |
| **1.120** | FES 2023 | QUnit | Modern `Lib.init({ apiVersion: 2 })` + `ElementRegistry` |
| **1.136** | FES 2025 | QUnit | Modern |
| **1.148** (dev pin in `ui5-dev.yaml`) | Cloud LTS | QUnit + local default | Modern |

Support floor: **≥ 1.71**. That covers FES 6.0 and every later FES-aligned long-term UI5 line we can still install from npm. Monthly cloud minors between LTS pins are not each given a CI job; the current LTS pin stands in for them.

Maintenance on SAP Business Technology Platform and maintenance of an on-premise front-end server product are not the same schedule. On-premise systems stay on FES-bound UI5 versions long after a line is marked “Out of maintenance” on the BTP version overview. This matrix follows the **FES product lines**, not only the BTP “Maintenance” column.

Two independent requirements:

| Requirement | Why |
|-------------|-----|
| **UI5 runtime** ≥ 1.71 | Library bootstrap + Element APIs |
| **Browser** with WebMCP | Tool registration / agent calls |

## Browser / W3C API churn

Concrete adaptations (`waitForToolsUntil`, `inputSchema` shape, hints, AbortSignals) live in **[webmcp-changes.md](webmcp-changes.md)** — one structured entry per upstream change, plus how the weekly watch works and what it does *not* cover.

## Horizon

Today WebMCP is **tools-first**. Spec authors left room for MCP-like resources/prompts later. Near-term surface also includes origin trial → stable, Gemini-in-Chrome, and human-in-the-loop confirmation / `requestUserInteraction`.

## Related: SAP Joule

WebMCP and [SAP Joule frontend actions](https://help.sap.com/) solve a similar business idea but are **not** the same stack. This library does **not** auto-register with Joule. Applications that want both can share `execute` business logic and wire Joule separately.
