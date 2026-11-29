# Usage guide

How `WebMcpTool` bridges UI5 Element lifecycle to WebMCP (`document.modelContext`).

## Lifecycle

There is **no** separate destroy-detection API. Cleanup is UI5 Element teardown + WebMCP’s `AbortSignal` on `registerTool`.

```mermaid
sequenceDiagram
  participant App
  participant List as sap.m.List
  participant Tool as WebMcpTool
  participant MC as document.modelContext

  App->>List: addDependent(tool)
  Tool->>Tool: init → schedule registration (microtask)
  Tool->>MC: registerTool(tool, { signal })
  Note over Tool,MC: AbortController kept on WebMcpTool

  App->>MC: agent / inspector invokes tool
  MC->>Tool: execute(input, { signal })
  Tool->>Tool: your execute fn

  App->>List: list.destroy()
  Note over List,Tool: UI5 destroys dependents
  List->>Tool: exit()
  Tool->>Tool: abort registration
  Note over MC: signal aborted → tool removed
```

| Step | What happens |
|------|----------------|
| **Attach** | Put `WebMcpTool` on a control via `addDependent(tool)` or XML `<dependents>`. |
| **Register** | `init` → batched refresh → `document.modelContext.registerTool(tool, { signal })`. |
| **Invoke** | Browser calls `execute(input, { signal })` → your `execute` property. Forward `signal` to `fetch()` / long work. |
| **Destroy host** | Parent `destroy()` destroys dependents → each `WebMcpTool.exit()`. |
| **Unregister** | `exit()` → `abort()`. WebMCP drops the tool. No `unregisterTool` call. |

If the tool is **not** a dependent, destroying the host does nothing to WebMCP — destroy the `WebMcpTool` Element itself (`tool.destroy()`). That aborts registration. There is no public `abort()` method.

### Two different `AbortSignal`s

| Signal | Passed via | Purpose |
|--------|------------|---------|
| **Registration** | `registerTool(..., { signal })` | Unregister when the Element is destroyed or disabled |
| **Execution** | `execute(input, { signal })` | Cancel an in-flight run |

From Chrome 153.0.8009.0, unregistering a tool **does not** cancel executions already in progress — forward the **execution** `signal` inside async handlers.

```ts
execute: async ({ url }, { signal }) => {
  const response = await fetch(url, { signal });
  return response.text();
}
```

Chrome 160+ also exposes `waitForToolsUntil`. `WebMcpTool` calls it automatically around each `registerTool` so agents do not snapshot a half-updated tool list.

## What the library abstracts

| Concern | Handled in | Your code |
|---------|------------|-----------|
| Register / unregister | `_refreshRegistration`, `_abortRegistration` | `addDependent` / XML `<dependents>` |
| Tool dictionary | Element properties → `ModelContextTool` | `name`, `title`, `description`, schemas, hints |
| Execute wiring | Wrapper forwards input + execution signal | `(input)` or `(input, { signal })` |
| Property coalescing | Microtask batch before `registerTool` | Set several properties without duplicate registers |
| Feature detect | `WebMcp.isSupported()` | One call |
| UI5 ↔ schema | `schemaFromFields` / `valuesFromFields` / `applyValuesToFields` | Named controls → `inputSchema` |

This is a **thin adapter**, not an opaque SDK. Property names stay 1:1 with WebMCP.

## Visible shared state (best practice)

Prefer tools that update the same model/controller path humans use so the UI refreshes. Avoid silent storage-only mutations and DOM click replay.

```ts
execute: async (input) => {
  const result = await Controllers.saveTodo(input);
  oModel.refresh(true);
  return result;
}
```

More: [Chrome WebMCP best practices](https://developer.chrome.com/docs/ai/webmcp/best-practices), [security](https://developer.chrome.com/docs/ai/webmcp/security).

## Guiding the LLM

WebMCP has no separate “instructions” field. Agents mainly see `description` / `title`, `inputSchema` / `outputSchema`, and annotation hints.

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
      description: "Short one-line todo text",
      minLength: 1,
      examples: ["Buy milk"],
    },
  },
  required: ["text"],
  additionalProperties: false,
} satisfies JsonSchema
```

Optional `outputSchema` describes structured return values (agents may reject non-conforming results). Omit it for plain text / free-form output.

## SAP Fiori elements

Yes — with the same Element. Fiori elements apps are still UI5 apps. Put `ui5.webmcp` in the Component dependencies like any other library, then create `WebMcpTool` instances from places you already customize:

| Place | Typical use |
|-------|-------------|
| **Controller extension** | Object Page / List Report hooks (`onInit`, after edit actions) |
| **Custom section / fragment** | Tools scoped to a custom UI block; `addDependent` on a control you own |
| **Component** | App-wide tools that outlive a single page |

What this library does **not** do: invent tools from OData / CDS annotations or wrap every standard Fiori elements action automatically. You name the tool, describe it, and call the same edit / action APIs your extension already uses so the UI stays in sync.

Floor is still OpenUI5 / SAPUI5 **≥ 1.71**. Most Fiori elements landscapes sit well above that.

## Schema from UI5 controls

```ts
import WebMcp from "ui5/webmcp/WebMcp";
import WebMcpTool from "ui5/webmcp/WebMcpTool";

const fields = { text: oInput, urgent: oCheckBox, priority: oSelect };

form.addDependent(
  new WebMcpTool({
    name: "save_todo",
    description: "Save the todo form into the list",
    inputSchema: WebMcp.schemaFromFields(fields),
    execute: async (input) => {
      WebMcp.applyValuesToFields(fields, input);
      return { ok: true };
    },
  })
);
```

Supported v1 controls: Input, TextArea, CheckBox, Switch, Select, ComboBox, MultiComboBox, RadioButtonGroup, DatePicker, DateTimePicker, TimePicker, StepInput, Slider. Property names are the **map keys**.

## XML view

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

## Debugging

Set `debug: true` on `WebMcpTool` for `sap/base/Log` messages (filter: `ui5.webmcp.WebMcpTool`). Events: `registered`, `unregistered`, `executed`, `executeFailed`.

| Layer | Behavior |
|-------|----------|
| `execute` throws / rejects | Propagates to the agent; fires `executeFailed` |
| Structured error payload | You may *return* `{ ok: false, error: "…" }` when the agent should keep talking |
| Register failures | Logged when `debug: true`; duplicate-name races retry once |

## Manual API vs library

| | Manual API | `WebMcpTool` |
|--|------------|--------------|
| Cleanup | You `abort()` | Element `exit` / Control dependents |
| XML metadata | No | Yes |
| Bindable `enabled` | DIY | Built-in |
| Schema from controls | DIY | `WebMcp.schemaFromFields` |

Use **manual** for exploration; use the **library** when tools should share control lifecycle.
