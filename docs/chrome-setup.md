# Chrome setup (try demos with an agent)

You can exercise tools with the in-page **Try call …** buttons without an agent. For natural-language testing you need Chrome’s WebMCP preview **and** the inspector extension.

## 1. Enable WebMCP in Chrome

1. Use a Chrome build that exposes the flag (Chrome 146+ / Beta / Canary as needed — see [Chrome WebMCP docs](https://developer.chrome.com/docs/ai/webmcp)).
2. Open [`chrome://flags/#enable-webmcp-testing`](chrome://flags/#enable-webmcp-testing).
3. Set **WebMCP for testing** to **Enabled**, then **Relaunch**.

`document.modelContext` is a secure-context API (`https` or `http://localhost`).

## 2. Install the Model Context Tool Inspector

Install Google’s **[WebMCP / Model Context Tool Inspector](https://chromewebstore.google.com/detail/webmcp-model-context-tool/gbpdfapgefenggkahomfgkhfehlcenpd)** (linked from the [Chrome WebMCP docs](https://developer.chrome.com/docs/ai/webmcp#imitate-agent-chat-with-the-inspector-extension)).

With it you can list tools, call them with JSON, or chat so Gemini picks tools.

## 3. Gemini API key (inspector chat)

1. Create a key in **[Google AI Studio](https://aistudio.google.com/apikey)**.
2. Open the inspector on a playground page → paste the key when prompted.
3. Try: *Add a todo called “ship WebMCP demo”*, then *List my todos*.

Without a key you can still use **manual execute** in the inspector and the playground **Try call …** buttons.

## Screenshots

### Calling tools

![Library demo B with registered tools beside the WebMCP inspector](screenshots/calling_tools.png)

Demo **B** with `add_item`, `list_items`, and `remove_item`. The inspector lists the same tools and drives them via natural language.

### Destroy related UI5 control → tools unregister

![After Destroy todo list — no tools in the page or inspector](screenshots/destroying_related_ui5control.png)

**Destroy todo list** destroys `WebMcpTool` dependents → registration `AbortSignal` → tools disappear from `getTools()` and the inspector.
