/*!
 * Playground C — XML View + Controller with WebMcpTool dependents.
 */
import Controller from "sap/ui/core/mvc/Controller";
import JSONModel from "sap/ui/model/json/JSONModel";
import StandardListItem from "sap/m/StandardListItem";
import { ListBase$DeleteEvent } from "sap/m/ListBase";
import WebMcpTool from "ui5/webmcp/WebMcpTool";
import {
	TODO_SCHEMAS,
	TodoItem,
	addTodo,
	appendActivity,
	listTodos,
	removeTodo,
	tryCallTool,
	wireToolActivity,
} from "local/shared/TodoPlayground";

/**
 * @namespace local.webmcp.mvc.controller
 */
export default class App extends Controller {
	private _model: JSONModel;

	public onInit(): void {
		this._model = new JSONModel({
			title: "C — Library XML View + Controller",
			approach:
				"WebMcpTool Elements declared as List dependents in XML. Destroy the list → tools unregister via UI5 lifecycle. debug=true → console + activity feed.",
			supported: false,
			statusText: "Checking WebMCP…",
			toolsText: "(none)",
			items: [
				{ id: "1", text: "Try the Chrome WebMCP flag" },
				{ id: "2", text: "Ask an agent to add_item" },
			],
			newText: "",
			activity: [],
		});
		this.getView().setModel(this._model);

		const addTool = this.byId("addItemTool") as WebMcpTool;
		const removeTool = this.byId("removeItemTool") as WebMcpTool;
		const listTool = this.byId("listItemsTool") as WebMcpTool;

		for (const tool of [addTool, removeTool, listTool]) {
			tool.setDebug(true);
			wireToolActivity(tool, this._model);
			tool.attachRegistered(() => {
				void this.onRefreshTools();
			});
			tool.attachUnregistered(() => {
				void this.onRefreshTools();
			});
		}

		addTool.setInputSchema(TODO_SCHEMAS.add_item);
		addTool.setExecute(({ text }: { text?: string }) =>
			Promise.resolve(addTodo(this._model, String(text ?? "").trim()))
		);

		removeTool.setInputSchema(TODO_SCHEMAS.remove_item);
		removeTool.setExecute(({ text }: { text?: string }) =>
			Promise.resolve(removeTodo(this._model, String(text ?? "").trim()))
		);

		listTool.setInputSchema(TODO_SCHEMAS.list_items);
		listTool.setExecute(() => Promise.resolve(listTodos(this._model)));

		appendActivity(
			this._model,
			"info",
			"Playground ready — Destroy todo list to see dependents unregister"
		);
		void this.onRefreshTools();
	}

	public onDestroyList(): void {
		const list = this.byId("todoList");
		if (!list) {
			appendActivity(this._model, "info", "List already destroyed");
			return;
		}
		appendActivity(
			this._model,
			"info",
			"Destroying todo List (XML WebMcpTool dependents will exit → unregister)…"
		);
		list.destroy();
		void this.onRefreshTools().then(() => {
			appendActivity(
				this._model,
				"info",
				"After destroy: Registered tools should be empty (when WebMCP is available). Reload page to recreate."
			);
		});
	}

	public onRecreateList(): void {
		appendActivity(
			this._model,
			"info",
			"XML demo: reload the page to recreate the List + dependents (or use demo B for in-place recreate)."
		);
		window.location.reload();
	}

	public onAddPress(): void {
		const text = String(this._model.getProperty("/newText") || "").trim();
		if (!text) {
			return;
		}
		addTodo(this._model, text);
		this._model.setProperty("/newText", "");
	}

	public onDeleteItem(oEvent: ListBase$DeleteEvent): void {
		const item = oEvent.getParameter("listItem") as StandardListItem;
		const ctx = item.getBindingContext();
		if (!ctx) {
			return;
		}
		const path = ctx.getPath();
		const index = parseInt(path.split("/").pop() || "-1", 10);
		const items = (this._model.getProperty("/items") as TodoItem[]).slice();
		if (index >= 0) {
			items.splice(index, 1);
			this._model.setProperty("/items", items);
		}
	}

	public onTryAddItem(): void {
		void tryCallTool(this._model, "add_item", {
			text: `Agent todo ${new Date().toLocaleTimeString()}`,
		});
	}

	public onTryListItems(): void {
		void tryCallTool(this._model, "list_items", {});
	}

	public onClearActivity(): void {
		this._model.setProperty("/activity", []);
	}

	public async onRefreshTools(): Promise<void> {
		const supported =
			typeof document !== "undefined" &&
			!!document.modelContext &&
			typeof document.modelContext.getTools === "function";
		this._model.setProperty("/supported", supported);
		if (!supported) {
			this._model.setProperty(
				"/statusText",
				"WebMCP not available. Enable chrome://flags/#enable-webmcp-testing (or join the origin trial) and reload."
			);
			this._model.setProperty("/toolsText", "(unavailable)");
			return;
		}
		this._model.setProperty(
			"/statusText",
			"WebMCP available (document.modelContext)."
		);
		const modelContext = document.modelContext;
		if (!modelContext) {
			return;
		}
		try {
			const tools = await modelContext.getTools();
			this._model.setProperty(
				"/toolsText",
				tools.length
					? tools.map((t) => t.name).join(", ")
					: "(no tools registered yet)"
			);
		} catch {
			this._model.setProperty("/toolsText", "(getTools failed)");
		}
	}
}
