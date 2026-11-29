import Controller from "sap/ui/core/mvc/Controller";
import JSONModel from "sap/ui/model/json/JSONModel";
import CheckBox from "sap/m/CheckBox";
import Input from "sap/m/Input";
import List from "sap/m/List";
import ListItemBase from "sap/m/ListItemBase";
import MessageBox from "sap/m/MessageBox";
import Select from "sap/m/Select";
import StandardListItem from "sap/m/StandardListItem";
import VBox from "sap/m/VBox";
import Event from "sap/ui/base/Event";
import WebMcp from "ui5/webmcp/WebMcp";
import WebMcpTool from "ui5/webmcp/WebMcpTool";
import type { WebMcpFieldMap } from "ui5/webmcp/schemaFromFields";

type TodoItem = {
	text: string;
	urgent: boolean;
	priority: "low" | "normal" | "high";
};

type AppData = {
	draft: TodoItem;
	todos: TodoItem[];
	meta: {
		subtitle: string;
		webmcpLabel: string;
		webmcpState: "Success" | "Warning" | "Error" | "None" | "Information";
		lifecycleHint: string;
	};
};

/**
 * Todo app that consumes `ui5-webmcp` from npm.
 *
 * Shows the two library hooks people usually want:
 * 1. `WebMcp.schemaFromFields` — JSON Schema from the form controls
 * 2. `list.addDependent(tool)` — tool lifetime follows the List
 *
 * @namespace ui5.webmcp.npm.consumer.controller
 */
export default class App extends Controller {
	private _model!: JSONModel;
	private _listHost!: VBox;

	onInit(): void {
		const supported = WebMcp.isSupported();
		this._model = new JSONModel({
			draft: { text: "", urgent: false, priority: "normal" },
			todos: [
				{ text: "Try jump-to-definition on WebMcpTool", urgent: false, priority: "high" },
				{ text: "Add a todo via the form", urgent: false, priority: "normal" }
			],
			meta: {
				subtitle: "npm package · TypeScript · XML view",
				webmcpLabel: supported ? "WebMCP available" : "WebMCP not in this browser",
				webmcpState: supported ? "Success" : "Warning",
				lifecycleHint:
					"WebMcpTool instances are dependents of the List. Destroy list → tools unregister via AbortSignal. Recreate remounts them with a fresh schemaFromFields snapshot."
			}
		} satisfies AppData);
		this.getView()?.setModel(this._model);

		const list = this.byId("todoList") as List;
		this._listHost = list.getParent() as VBox;
		this._mountTools(list);
	}

	/** Map of schema property names → live form controls (source for schemaFromFields). */
	private _fields(): WebMcpFieldMap {
		return {
			text: this.byId("todoText") as Input,
			urgent: this.byId("todoUrgent") as CheckBox,
			priority: this.byId("todoPriority") as Select
		};
	}

	private _mountTools(list: List): void {
		const fields = this._fields();
		// Jump-to-definition lands in node_modules/ui5-webmcp …/schemaFromFields.d.ts
		const inputSchema = WebMcp.schemaFromFields(fields);

		// WebMCP tool.execute is async (returns Promise). `async` here is correct.
		// @typescript-eslint/require-await only nags when a body has no `await` yet
		// (e.g. sync model updates). Real apps almost always `await fetch` / OData.
		const addTool = new WebMcpTool({
			debug: true,
			name: "add_todo",
			title: "Add todo",
			description:
				"Add a todo using the same fields as the form (text, urgent, priority). Prefer this over inventing free-form shapes.",
			inputSchema,
			// Annotate params: until npm ships WebMcpExecuteFn on
			// $WebMcpToolSettings, the generator types `execute` as Function.
			execute: async (
				input: object,
				options?: { signal?: AbortSignal }
			) => {
				void options?.signal; // cancel in-flight work when the agent aborts
				const values = input as Partial<TodoItem>;
				WebMcp.applyValuesToFields(fields, values as Record<string, unknown>);
				const item = this._readDraft();
				if (!item.text) {
					return { ok: false, error: "text is required" };
				}
				this._pushTodo(item);
				this._resetDraft();
				return { ok: true, count: this._todos().length, item };
			}
		});

		const listTool = new WebMcpTool({
			debug: true,
			name: "list_todos",
			title: "List todos",
			description: "Return the current todo list as { count, items }",
			readOnlyHint: true,
			inputSchema: { type: "object", properties: {}, additionalProperties: false },
			execute: async () => ({
				count: this._todos().length,
				items: this._todos()
			})
		});

		const removeTool = new WebMcpTool({
			debug: true,
			name: "remove_todo",
			title: "Remove todo",
			description: "Remove a todo by exact text match",
			inputSchema: {
				type: "object",
				properties: {
					text: { type: "string", description: "Exact todo text to remove", minLength: 1 }
				},
				required: ["text"],
				additionalProperties: false
			},
			execute: async (input: object) => {
				const text = String((input as { text?: string }).text ?? "").trim();
				const before = this._todos().length;
				this._model.setProperty(
					"/todos",
					this._todos().filter((t) => t.text !== text)
				);
				return {
					ok: true,
					removed: before - this._todos().length,
					count: this._todos().length
				};
			}
		});

		// Lifecycle: destroying `list` destroys these Elements → unregister
		list.addDependent(addTool);
		list.addDependent(listTool);
		list.addDependent(removeTool);
	}

	onAddPress(): void {
		const item = this._readDraft();
		if (!item.text) {
			MessageBox.error("Enter todo text first.");
			return;
		}
		this._pushTodo(item);
		this._resetDraft();
	}

	onDelete(event: Event): void {
		const item = (event as Event & { getParameter(n: "listItem"): ListItemBase }).getParameter(
			"listItem"
		);
		const ctx = item.getBindingContext();
		if (!ctx) {
			return;
		}
		const path = ctx.getPath(); // e.g. /todos/0
		const index = Number(path.split("/").pop());
		const todos = this._todos().slice();
		todos.splice(index, 1);
		this._model.setProperty("/todos", todos);
	}

	onDestroyList(): void {
		const list = this.byId("todoList") as List | undefined;
		if (!list) {
			MessageBox.information("List already destroyed — tools should be unregistered.");
			return;
		}
		list.destroy();
		this._model.setProperty(
			"/meta/lifecycleHint",
			"List destroyed. WebMcpTool dependents exited → registration AbortSignal fired. Use Recreate to remount."
		);
	}

	onRecreateList(): void {
		if (this.byId("todoList")) {
			MessageBox.information("Destroy the list first, then recreate.");
			return;
		}

		const list = new List(this.createId("todoList"), {
			headerText: "Todos",
			mode: "Delete",
			noDataText: "No todos yet — add one or let an agent call add_todo",
			delete: (e) => this.onDelete(e)
		});
		list.bindItems({
			path: "/todos",
			template: new StandardListItem({
				title: "{text}",
				description: "{= (${urgent} ? 'Urgent · ' : '') + 'Priority: ' + ${priority} }",
				info: "{priority}",
				type: "Inactive"
			})
		});

		// Keep list above the MessageStrip (form=0, list=1, strip=2)
		this._listHost.insertItem(list, 1);
		this._mountTools(list);
		this._model.setProperty(
			"/meta/lifecycleHint",
			"List recreated. Fresh WebMcpTool dependents mounted with schemaFromFields from the form controls."
		);
	}

	onShowSchema(): void {
		const schema = WebMcp.schemaFromFields(this._fields());
		MessageBox.information(JSON.stringify(schema, null, 2), {
			title: "WebMcp.schemaFromFields(text, urgent, priority)"
		});
	}

	private _todos(): TodoItem[] {
		return (this._model.getProperty("/todos") as TodoItem[]) ?? [];
	}

	private _readDraft(): TodoItem {
		// Prefer live control values (same path an agent would fill via applyValuesToFields)
		const fromFields = WebMcp.valuesFromFields(this._fields()) as Partial<TodoItem>;
		return {
			text: String(fromFields.text ?? "").trim(),
			urgent: Boolean(fromFields.urgent),
			priority: (fromFields.priority as TodoItem["priority"]) || "normal"
		};
	}

	private _pushTodo(item: TodoItem): void {
		this._model.setProperty("/todos", [...this._todos(), item]);
	}

	private _resetDraft(): void {
		this._model.setProperty("/draft", { text: "", urgent: false, priority: "normal" });
		(this.byId("todoText") as Input).setValue("");
		(this.byId("todoUrgent") as CheckBox).setSelected(false);
		(this.byId("todoPriority") as Select).setSelectedKey("normal");
	}
}
