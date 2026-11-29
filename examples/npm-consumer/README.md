# npm consumer — TypeScript todo sample

OpenUI5 **todo app** (XML view + TypeScript) that depends on **`ui5-webmcp` from the public npm registry** (not a local `file:` link).

`package.json` pins `"ui5-webmcp": "next"`, so each `npm install` resolves the current npm **`next`** dist-tag.

## What to look at

| File | Why |
|------|-----|
| `webapp/controller/App.controller.ts` | `WebMcp.schemaFromFields`, `applyValuesToFields`, `list.addDependent(new WebMcpTool(…))` — jump-to-definition into the npm package `.d.ts` |
| `webapp/view/App.view.xml` | Form controls that feed the schema (Input / CheckBox / Select) + todo List |

Human path: fill the form → **Add**. Agent path: tools `add_todo` / `list_todos` / `remove_todo` registered on the List. **Destroy list** unregisters tools via Element lifecycle; **Recreate** remounts them. **Show schemaFromFields JSON** dumps the live schema built from the form.

## Run

```bash
cd examples/npm-consumer
npm install
npm start
```

http://localhost:8082 — open `App.controller.ts` in the editor and Cmd/Ctrl-click `WebMcpTool` / `schemaFromFields`.

WebMCP `execute` is **async** (must return a `Promise`). Using `async (input, { signal }) => { … }` is normal. `@typescript-eslint/require-await` only complains when the body has no `await` yet — that is an ESLint style rule, not the WebMCP API. Until a release that exports `WebMcpExecuteFn` and narrows `$WebMcpToolSettings.execute`, npm `@next` may still hover as generic UI5 `Function` on the constructor settings object (`@ui5/ts-interface-generator` + `type: "function"` — UI5/typescript#406).

## Theme (Horizon)

UI5 CLI only serves theme CSS for theme libraries listed under `framework.libraries` in `ui5.yaml`. For `data-sap-ui-theme="sap_horizon"` that means **`themelib_sap_horizon`** (same pattern as the [UI5 TypeScript helloworld](https://github.com/SAP-samples/ui5-typescript-helloworld) and SAP `ui5 add … themelib_sap_horizon` tutorials). Omit it and `/resources/.../themes/sap_horizon/library.css` returns HTML 404 — browser refuses the stylesheet (MIME `text/html`) and the app looks unthemed.

## Preload

Declare `ui5.webmcp` in `data-sap-ui-libs` + manifest `libs`. The package ships `library-preload.js`. Productive builds use it; `ui5 serve` may still load individual modules for DX. Embed with `npm run build` (`includeDependency: [ui5.webmcp]`).

## Prove install (no browser)

```bash
npm run prove
```
