/*!
 * Playground A — Manual WebMCP (no ui5.webmcp library).
 *
 * Contrast with B/C: destroying the List does NOT unregister tools. You must abort.
 */
import Log from "sap/base/Log";
import List from "sap/m/List";
import {
	TODO_SCHEMAS,
	addTodo,
	appendActivity,
	createFreshTodoList,
	createTodoModel,
	createTodoPage,
	listTodos,
	removeTodo,
} from "local/shared/TodoPlayground";

const LOG_COMPONENT = "webmcp.manual";

const model = createTodoModel({
	title: "A — Manual vanilla TypeScript",
	approach:
		"Raw document.modelContext.registerTool + AbortController. Destroying the List does NOT unregister tools — that is the pain point the library solves. Use Abort tools (manual).",
});

const abortControllers: AbortController[] = [];

const { refreshTools, root, replaceList, clearListHost, getList } = createTodoPage(
	model,
	{
		lifecycle: {
			destroyHint:
				"Manual API: Destroy list only removes UI. Tools stay registered until you click Abort tools (manual).",
			onDestroyList: () => {
				destroyList();
			},
			onRecreateList: () => {
				recreateList();
			},
			onAbortTools: () => {
				abortAllTools();
			},
		},
	}
);

function destroyList(): void {
	const list: List | null = getList();
	if (!list) {
		appendActivity(model, "info", "List already destroyed");
		return;
	}
	list.destroy();
	clearListHost();
	appendActivity(
		model,
		"error",
		"List destroyed — tools STILL registered. Refresh / Try call still work until Abort."
	);
	void refreshTools();
}

function recreateList(): void {
	if (getList()) {
		appendActivity(model, "info", "List still present — destroy it first");
		return;
	}
	replaceList(createFreshTodoList(model));
	appendActivity(model, "info", "List UI recreated (tools were never tied to it)");
}

function abortAllTools(): void {
	for (const ac of abortControllers) {
		ac.abort();
	}
	abortControllers.length = 0;
	appendActivity(model, "info", "Aborted all tool registrations (manual cleanup)");
	void refreshTools();
}

function wrapExecute(
	name: string,
	fn: (input: object, options?: ToolExecuteCallbackOptions) => Promise<unknown>
): (input: object, options?: ToolExecuteCallbackOptions) => Promise<unknown> {
	return async (input: object, options?: ToolExecuteCallbackOptions) => {
		Log.info(`Executing "${name}"`, JSON.stringify(input), LOG_COMPONENT);
		appendActivity(model, "info", `Executing "${name}" ← ${JSON.stringify(input)}`);
		try {
			const result = await fn(input, options);
			Log.info(`Executed "${name}"`, JSON.stringify(result), LOG_COMPONENT);
			appendActivity(
				model,
				"executed",
				`Executed "${name}" → ${JSON.stringify(result)}`
			);
			return result;
		} catch (error) {
			const message = error instanceof Error ? error.message : safeError(error);
			Log.error(`Execute failed "${name}"`, message, LOG_COMPONENT);
			appendActivity(model, "error", `Failed "${name}" — ${message}`);
			throw error;
		}
	};
}

async function registerManualTools(): Promise<void> {
	const modelContext = document.modelContext;
	if (!modelContext?.registerTool) {
		appendActivity(model, "error", "document.modelContext unavailable");
		await refreshTools();
		return;
	}

	const register = async (tool: ModelContextTool): Promise<void> => {
		const ac = new AbortController();
		abortControllers.push(ac);
		Log.info(`Registering "${tool.name}"`, undefined, LOG_COMPONENT);
		await modelContext.registerTool(tool, { signal: ac.signal });
		appendActivity(model, "registered", `Registered "${tool.name}"`);
	};

	await register({
		name: "add_item",
		description: "Add an item to the todo list",
		inputSchema: TODO_SCHEMAS.add_item,
		execute: wrapExecute("add_item", (input) =>
			Promise.resolve(addTodo(model, String((input as { text?: string }).text ?? "").trim()))
		),
	});

	await register({
		name: "remove_item",
		description: "Remove a todo item by exact text",
		inputSchema: TODO_SCHEMAS.remove_item,
		execute: wrapExecute("remove_item", (input) =>
			Promise.resolve(
				removeTodo(model, String((input as { text?: string }).text ?? "").trim())
			)
		),
	});

	await register({
		name: "list_items",
		description: "List all todo items (returns { count, items })",
		inputSchema: TODO_SCHEMAS.list_items,
		annotations: { readOnlyHint: true },
		execute: wrapExecute("list_items", () => Promise.resolve(listTodos(model))),
	});

	appendActivity(
		model,
		"info",
		"Ready — Destroy list (tools stay), then Abort tools (manual)"
	);
	await refreshTools();
}

window.addEventListener("beforeunload", abortAllTools);

root.placeAt("content");
void registerManualTools();

function safeError(error: unknown): string {
	if (typeof error === "string") {
		return error;
	}
	try {
		return JSON.stringify(error);
	} catch {
		return "[unserializable]";
	}
}
