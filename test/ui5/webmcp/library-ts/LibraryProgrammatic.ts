/*!
 * Playground B — Library programmatic TypeScript (WebMcpTool + dependents).
 *
 * Tools are dependents of the todo List. Destroying the List unregisters tools
 * via Element.exit → AbortSignal (the main library benefit vs manual WebMCP).
 */
import List from "sap/m/List";
import WebMcpTool from "ui5/webmcp/WebMcpTool";
import {
	TODO_SCHEMAS,
	addTodo,
	appendActivity,
	createFreshTodoList,
	createTodoModel,
	createTodoPage,
	listTodos,
	removeTodo,
	wireToolActivity,
} from "local/shared/TodoPlayground";

const model = createTodoModel({
	title: "B — Library programmatic TypeScript",
	approach:
		"WebMcpTool Elements are List dependents. Destroy the todo list → tools unregister via UI5 lifecycle. Recreate remounts tools. debug=true → sap/base/Log + activity feed.",
});

const {
	list: initialList,
	refreshTools,
	root,
	replaceList,
	clearListHost,
	getList,
} = createTodoPage(model, {
	lifecycle: {
		destroyHint:
			"Library gain: Destroy todo list destroys WebMcpTool dependents → AbortSignal → tools disappear from getTools().",
		onDestroyList: () => destroyList(),
		onRecreateList: () => recreateList(),
	},
});

function mountToolsOnList(host: List): void {
	const tools = [
		new WebMcpTool({
			debug: true,
			name: "add_item",
			description: "Add an item to the todo list",
			inputSchema: TODO_SCHEMAS.add_item,
			execute: ({ text }: { text?: string }) =>
				Promise.resolve(addTodo(model, String(text ?? "").trim())),
		}),
		new WebMcpTool({
			debug: true,
			name: "remove_item",
			description: "Remove a todo item by exact text",
			inputSchema: TODO_SCHEMAS.remove_item,
			execute: ({ text }: { text?: string }) =>
				Promise.resolve(removeTodo(model, String(text ?? "").trim())),
		}),
		new WebMcpTool({
			debug: true,
			name: "list_items",
			description: "List all todo items (returns { count, items })",
			inputSchema: TODO_SCHEMAS.list_items,
			readOnlyHint: true,
			execute: () => Promise.resolve(listTodos(model)),
		}),
	];

	for (const tool of tools) {
		wireToolActivity(tool, model);
		tool.attachRegistered(() => {
			void refreshTools();
		});
		tool.attachUnregistered(() => {
			void refreshTools();
		});
		host.addDependent(tool);
	}
}

function destroyList(): void {
	const list = getList();
	if (!list) {
		appendActivity(model, "info", "List already destroyed");
		return;
	}
	appendActivity(
		model,
		"info",
		"Destroying todo List (WebMcpTool dependents will exit → unregister)…"
	);
	list.destroy();
	clearListHost();
	void refreshTools().then(() => {
		appendActivity(
			model,
			"info",
			"After destroy: Registered tools should be empty (when WebMCP is available)"
		);
	});
}

function recreateList(): void {
	if (getList()) {
		appendActivity(model, "info", "List still present — destroy it first");
		return;
	}
	const list = createFreshTodoList(model);
	replaceList(list);
	mountToolsOnList(list);
	appendActivity(model, "info", "Recreated List and remounted WebMcpTool dependents");
	void refreshTools();
}

if (initialList) {
	mountToolsOnList(initialList);
}
root.placeAt("content");
appendActivity(
	model,
	"info",
	"Playground ready — try Destroy todo list to see automatic unregister"
);
void refreshTools();
