/*!
 * Shared todo-list playground shell for WebMCP demos.
 */
import Page from "sap/m/Page";
import VBox from "sap/m/VBox";
import HBox from "sap/m/HBox";
import Title from "sap/m/Title";
import Text from "sap/m/Text";
import Input from "sap/m/Input";
import Button from "sap/m/Button";
import List from "sap/m/List";
import StandardListItem from "sap/m/StandardListItem";
import CustomListItem from "sap/m/CustomListItem";
import MessageStrip from "sap/m/MessageStrip";
import Panel from "sap/m/Panel";
import ScrollContainer from "sap/m/ScrollContainer";
import Shell from "sap/m/Shell";
import App from "sap/m/App";
import JSONModel from "sap/ui/model/json/JSONModel";
import Event from "sap/ui/base/Event";
import Control from "sap/ui/core/Control";

export type TodoItem = { id: string; text: string };

export type ActivityKind = "info" | "registered" | "executed" | "error";

export type ActivityEntry = {
	id: string;
	time: string;
	kind: ActivityKind;
	message: string;
};

/** Duck-typed surface so library demos can wire WebMcpTool without coupling the manual demo. */
export interface ToolActivitySource {
	getName(): string;
	attachRegistered(fn: () => void): void;
	attachUnregistered(fn: () => void): void;
	attachExecuted(fn: (oEvent: Event) => void): void;
	attachExecuteFailed(fn: (oEvent: Event) => void): void;
}

export interface TodoPlaygroundModel {
	title: string;
	approach: string;
	supported: boolean;
	statusText: string;
	toolsText: string;
	items: TodoItem[];
	newText: string;
	activity: ActivityEntry[];
}

const MAX_ACTIVITY = 40;

export function createTodoModel(partial: Partial<TodoPlaygroundModel>): JSONModel {
	return new JSONModel({
		title: "WebMCP Todo Playground",
		approach: "",
		supported: false,
		statusText: "Checking WebMCP…",
		toolsText: "(none)",
		items: [
			{ id: "1", text: "Try the Chrome WebMCP flag" },
			{ id: "2", text: "Ask an agent to add_item" },
		],
		newText: "",
		activity: [],
		...partial,
	} satisfies TodoPlaygroundModel);
}

export function appendActivity(
	model: JSONModel,
	kind: ActivityKind,
	message: string
): void {
	const entry: ActivityEntry = {
		id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
		time: new Date().toLocaleTimeString(),
		kind,
		message,
	};
	const prev = (model.getProperty("/activity") as ActivityEntry[]) || [];
	model.setProperty("/activity", [entry, ...prev].slice(0, MAX_ACTIVITY));
}

/**
 * Wire WebMcpTool lifecycle events into the playground activity feed.
 */
export function wireToolActivity(tool: ToolActivitySource, model: JSONModel): void {
	tool.attachRegistered(() => {
		appendActivity(model, "registered", `Registered "${tool.getName()}"`);
	});
	tool.attachUnregistered(() => {
		appendActivity(model, "info", `Unregistered "${tool.getName()}"`);
	});
	tool.attachExecuted((oEvent: Event) => {
		const params = oEvent.getParameters() as {
			input?: object;
			result?: unknown;
		};
		appendActivity(
			model,
			"executed",
			`Executed "${tool.getName()}" ← ${safeString(params.input)} → ${safeString(params.result)}`
		);
	});
	tool.attachExecuteFailed((oEvent: Event) => {
		const params = oEvent.getParameters() as {
			input?: object;
			error?: unknown;
		};
		appendActivity(
			model,
			"error",
			`Failed "${tool.getName()}" ← ${safeString(params.input)} — ${safeString(params.error)}`
		);
	});
}

/**
 * Invoke a registered tool via document.modelContext.executeTool (when available).
 * Useful to demo activity without the Chrome inspector.
 */
export async function tryCallTool(
	model: JSONModel,
	name: string,
	input: object
): Promise<void> {
	const modelContext = document.modelContext;
	if (!modelContext?.getTools || !modelContext.executeTool) {
		appendActivity(
			model,
			"error",
			`Cannot call "${name}" — modelContext.executeTool unavailable`
		);
		return;
	}
	try {
		const tools = await modelContext.getTools();
		const tool = tools.find((t) => t.name === name);
		if (!tool) {
			appendActivity(model, "error", `Tool "${name}" not found in getTools()`);
			return;
		}
		appendActivity(model, "info", `Calling "${name}" via executeTool…`);
		// webmcp-types ≥ 0.2: executeTool takes an input object (not a JSON string).
		const result = await modelContext.executeTool(tool, input);
		appendActivity(
			model,
			"executed",
			`executeTool("${name}") → ${safeString(result)}`
		);
		await refreshRegisteredTools(model);
	} catch (error) {
		appendActivity(model, "error", `executeTool("${name}") failed: ${safeString(error)}`);
	}
}

export type TodoPageLifecycleHandlers = {
	/**
	 * Destroy the todo List (and, for library demos, its WebMcpTool dependents).
	 */
	onDestroyList: () => void;
	/**
	 * Recreate the List and re-attach tools (library) or just restore UI (manual).
	 */
	onRecreateList: () => void;
	/** Manual demos: abort AbortControllers without destroying UI. */
	onAbortTools?: () => void;
	/** Optional label explaining what Destroy does in this demo. */
	destroyHint?: string;
};

export type CreateTodoPageOptions = {
	lifecycle?: TodoPageLifecycleHandlers;
};

/** Public API returned by {@link createTodoPage}. */
export type TodoPageApi = {
	page: Page;
	/** Current todo list, or `null` after {@link TodoPageApi.clearListHost}. */
	list: List | null;
	listContainer: VBox;
	refreshTools: () => Promise<void>;
	root: Shell;
	replaceList: (newList: List) => void;
	clearListHost: () => void;
	getList: () => List | null;
};

export function createTodoPage(
	model: JSONModel,
	options: CreateTodoPageOptions = {}
): TodoPageApi {
	let list: List | null = createTodoList(model);

	const listContainer = new VBox({
		width: "100%",
		renderType: "Bare",
		items: [list],
	});

	const input = new Input({
		width: "20rem",
		placeholder: "New todo…",
		value: "{/newText}",
		submit: () => addFromInput(model),
	});

	const addBtn = new Button({
		text: "Add",
		type: "Emphasized",
		press: () => addFromInput(model),
	});

	const refreshTools = (): Promise<void> => refreshRegisteredTools(model);

	const statusStrip = new MessageStrip({
		text: "{/statusText}",
		type: "{= ${/supported} ? 'Success' : 'Warning' }",
		showIcon: true,
	});
	statusStrip.addStyleClass("sapUiSmallMarginBottom");

	const approachText = new Text({ text: "{/approach}" });
	approachText.addStyleClass("sapUiSmallMarginBottom");

	const toolsText = new Text({ text: "{/toolsText}" });
	toolsText.addStyleClass("sapUiTinyMargin");

	const todosTitle = new Title({
		text: "Todos",
		level: "H2",
	});
	todosTitle.addStyleClass("sapUiSmallMarginTop");

	const activityTitle = new Title({
		text: "Tool activity",
		level: "H2",
	});
	activityTitle.addStyleClass("sapUiSmallMarginTop");

	const activityList = new List({
		id: "activityList",
		noDataText: "No tool activity yet — register tools or call one below.",
		items: {
			path: "/activity",
			template: new CustomListItem({
				content: [
					new VBox({
						items: [
							new Text({
								text: "{time} · {kind}",
								wrapping: false,
							}).addStyleClass("sapUiTinyMarginBottom"),
							new Text({ text: "{message}", wrapping: true }),
						],
					}).addStyleClass("sapUiTinyMargin"),
				],
			}),
		},
	});

	const activityScroller = new ScrollContainer({
		width: "100%",
		height: "14rem",
		vertical: true,
		horizontal: false,
		focusable: true,
		content: [activityList],
	});
	activityScroller.addStyleClass("sapUiTinyMarginTop");

	const tip = new MessageStrip({
		text: "Tip: use “Try call …” to simulate an agent, or Chrome’s Model Context Tool Inspector for natural language. Use Destroy list to see UI5 lifecycle unregister.",
		type: "Information",
		showIcon: true,
	});
	tip.addStyleClass("sapUiSmallMarginTop");

	const toolButtons: Button[] = [
		new Button({
			text: "Refresh tool list",
			press: () => {
				void refreshTools();
			},
		}),
		new Button({
			text: "Try call add_item",
			press: () => {
				void tryCallTool(model, "add_item", {
					text: `Agent todo ${new Date().toLocaleTimeString()}`,
				});
			},
		}),
		new Button({
			text: "Try call list_items",
			press: () => {
				void tryCallTool(model, "list_items", {});
			},
		}),
		new Button({
			text: "Clear activity",
			press: () => {
				model.setProperty("/activity", []);
			},
		}),
	];

	const lifecycleItems: Control[] = [];
	if (options.lifecycle) {
		const { onDestroyList, onRecreateList, onAbortTools, destroyHint } =
			options.lifecycle;
		const lifecycleButtons = [
			new Button({
				text: "Destroy todo list",
				type: "Reject",
				press: () => onDestroyList(),
			}),
			new Button({
				text: "Recreate todo list",
				type: "Emphasized",
				press: () => onRecreateList(),
			}),
		];
		if (onAbortTools) {
			lifecycleButtons.push(
				new Button({
					text: "Abort tools (manual)",
					type: "Attention",
					press: () => onAbortTools(),
				})
			);
		}
		lifecycleItems.push(
			new Title({
				text: "UI5 lifecycle",
				level: "H2",
			}).addStyleClass("sapUiSmallMarginTop"),
			new Text({
				text:
					destroyHint ||
					"Destroy the todo List. With WebMcpTool dependents, tools unregister automatically.",
			}).addStyleClass("sapUiTinyMarginBottom"),
			new HBox({
				wrap: "Wrap",
				items: lifecycleButtons,
			})
		);
	}

	const content = new VBox({
		width: "100%",
		renderType: "Bare",
		items: [
			statusStrip,
			approachText,
			new Panel({
				headerText: "Registered tools",
				expandable: false,
				content: [
					toolsText,
					new HBox({
						wrap: "Wrap",
						items: toolButtons,
					}).addStyleClass("sapUiTinyMarginTop"),
				],
			}),
			todosTitle,
			new HBox({
				alignItems: "Center",
				items: [input, addBtn],
			}).addStyleClass("sapUiSmallMarginBottom"),
			listContainer,
			...lifecycleItems,
			activityTitle,
			activityScroller,
			tip,
		],
	});
	content.addStyleClass("sapUiSmallMargin");

	const page = new Page({
		title: "{/title}",
		enableScrolling: true,
		content: [content],
	});

	page.setModel(model);

	const app = new App({
		pages: [page],
	});
	const root = new Shell({
		appWidthLimited: false,
		app,
	});

	const replaceList = (newList: List): void => {
		listContainer.destroyItems();
		list = newList;
		listContainer.addItem(newList);
	};

	const clearListHost = (): void => {
		listContainer.destroyItems();
		list = null;
	};

	const getList = (): List | null => list;

	return {
		page,
		list,
		listContainer,
		refreshTools,
		root,
		replaceList,
		clearListHost,
		getList,
	};
}

function createTodoList(model: JSONModel): List {
	return new List({
		id: `todoList-${Date.now()}`,
		mode: "Delete",
		items: {
			path: "/items",
			template: new StandardListItem({
				title: "{text}",
				type: "Active",
			}),
		},
		delete: (oEvent) => {
			const item = oEvent.getParameter("listItem") as StandardListItem;
			const ctx = item.getBindingContext();
			if (!ctx) {
				return;
			}
			const path = ctx.getPath();
			const index = parseInt(path.split("/").pop() || "-1", 10);
			const items = (model.getProperty("/items") as TodoItem[]).slice();
			if (index >= 0) {
				items.splice(index, 1);
				model.setProperty("/items", items);
			}
		},
	});
}

/** Public factory so demos can recreate the List after destroy. */
export function createFreshTodoList(model: JSONModel): List {
	return createTodoList(model);
}

async function refreshRegisteredTools(model: JSONModel): Promise<void> {
	const supported =
		typeof document !== "undefined" &&
		!!document.modelContext &&
		typeof document.modelContext.getTools === "function";
	model.setProperty("/supported", supported);
	if (!supported) {
		model.setProperty(
			"/statusText",
			"WebMCP not available. Enable chrome://flags/#enable-webmcp-testing (or join the origin trial) and reload."
		);
		model.setProperty("/toolsText", "(unavailable)");
		return;
	}
	model.setProperty("/statusText", "WebMCP available (document.modelContext).");
	try {
		const modelContext = document.modelContext;
		if (!modelContext) {
			model.setProperty("/toolsText", "(unavailable)");
			return;
		}
		const tools = await modelContext.getTools();
		model.setProperty(
			"/toolsText",
			tools.length
				? tools.map((t) => t.name).join(", ")
				: "(no tools registered yet)"
		);
	} catch {
		model.setProperty("/toolsText", "(getTools failed)");
	}
}

function addFromInput(model: JSONModel): void {
	const text = String(model.getProperty("/newText") || "").trim();
	if (!text) {
		return;
	}
	const items = (model.getProperty("/items") as TodoItem[]).slice();
	items.push({ id: String(Date.now()), text });
	model.setProperty("/items", items);
	model.setProperty("/newText", "");
}

function safeString(value: unknown): string {
	if (value instanceof Error) {
		return value.message;
	}
	if (typeof value === "string") {
		return value;
	}
	if (value === undefined) {
		return "undefined";
	}
	if (value === null) {
		return "null";
	}
	try {
		return JSON.stringify(value);
	} catch {
		return "[unserializable]";
	}
}

/** Shared tool schemas / helpers for demos. */
export const TODO_SCHEMAS = {
	add_item: {
		type: "object",
		properties: {
			text: {
				type: "string",
				description:
					"Exact todo text to add. Keep it short (one line). Do not wrap in quotes.",
				minLength: 1,
				maxLength: 200,
				examples: ["Buy milk", "Ship WebMCP demo"],
			},
		},
		required: ["text"],
		additionalProperties: false,
	},
	remove_item: {
		type: "object",
		properties: {
			text: {
				type: "string",
				description:
					"Exact title of an existing todo to remove (must match list_items output).",
				minLength: 1,
				examples: ["Buy milk"],
			},
		},
		required: ["text"],
		additionalProperties: false,
	},
	list_items: {
		type: "object",
		description: "No parameters. Always pass an empty object {}.",
		properties: {},
		additionalProperties: false,
	},
} as const satisfies Record<string, JsonSchema>;


export type AddTodoResult = {
	ok: true;
	action: "add";
	item: TodoItem;
	count: number;
};

export type RemoveTodoResult = {
	ok: boolean;
	action: "remove";
	text: string;
	removed: TodoItem | null;
	count: number;
};

export type ListTodosResult = {
	ok: true;
	action: "list";
	count: number;
	items: TodoItem[];
};

export function addTodo(model: JSONModel, text: string): AddTodoResult {
	const items = (model.getProperty("/items") as TodoItem[]).slice();
	const item: TodoItem = { id: String(Date.now()), text };
	items.push(item);
	model.setProperty("/items", items);
	return { ok: true, action: "add", item, count: items.length };
}

export function removeTodo(model: JSONModel, text: string): RemoveTodoResult {
	const items = (model.getProperty("/items") as TodoItem[]).slice();
	const index = items.findIndex((i) => i.text === text);
	if (index < 0) {
		return {
			ok: false,
			action: "remove",
			text,
			removed: null,
			count: items.length,
		};
	}
	const [removed] = items.splice(index, 1);
	model.setProperty("/items", items);
	return { ok: true, action: "remove", text, removed, count: items.length };
}

export function listTodos(model: JSONModel): ListTodosResult {
	const items = (model.getProperty("/items") as TodoItem[]) || [];
	return {
		ok: true,
		action: "list",
		count: items.length,
		items: items.map((i) => ({ ...i })),
	};
}
