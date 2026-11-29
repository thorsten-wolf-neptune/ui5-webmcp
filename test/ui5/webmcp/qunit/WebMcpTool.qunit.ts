/*!
 * ${copyright}
 */
import List from "sap/m/List";
import WebMcpTool from "ui5/webmcp/WebMcpTool";

type RegisterCall = {
	tool: ModelContextTool;
	options?: ModelContextRegisterToolOptions;
};

let registers: RegisterCall[] = [];
let aborted: string[] = [];
let originalModelContext: ModelContext | undefined;

function installFakeModelContext(): void {
	registers = [];
	aborted = [];
	originalModelContext = document.modelContext;

	// Cast via unknown: fake only implements the ModelContext surface WebMcpTool exercises.
	const fakeContext = {
		async registerTool(tool: ModelContextTool, options?: ModelContextRegisterToolOptions) {
			registers.push({ tool, options });
			if (options?.signal) {
				options.signal.addEventListener("abort", () => {
					aborted.push(tool.name);
				});
			}
		},
		waitForToolsUntil(_promise: Promise<unknown>) {
			void _promise;
			/* no-op — WebMcpTool gates registration with this on Chrome 160+ */
		},
		async getTools() {
			return registers
				.filter((r) => !aborted.includes(r.tool.name))
				.map((r) => ({
					name: r.tool.name,
					title: r.tool.title ?? r.tool.name,
					description: r.tool.description,
					inputSchema: r.tool.inputSchema ?? null,
					outputSchema: r.tool.outputSchema ?? null,
					origin: location.origin,
					source: window,
					annotations: r.tool.annotations ?? null,
				}));
		},
		async executeTool() {
			return "";
		},
		ontoolchange: null,
		ontoolactivated: null,
		ontoolcancel: null,
		addEventListener() {
			/* no-op */
		},
		removeEventListener() {
			/* no-op */
		},
		dispatchEvent() {
			return false;
		},
	} as unknown as ModelContext;

	Object.defineProperty(document, "modelContext", {
		configurable: true,
		writable: true,
		value: fakeContext,
	});
}

function restoreModelContext(): void {
	if (originalModelContext === undefined) {
		delete (document as { modelContext?: ModelContext }).modelContext;
	} else {
		Object.defineProperty(document, "modelContext", {
			configurable: true,
			writable: true,
			value: originalModelContext,
		});
	}
}

QUnit.module("WebMcpTool lifecycle", {
	beforeEach: installFakeModelContext,
	afterEach: restoreModelContext,
});

QUnit.test("registers when enabled with name + description", async (assert) => {
	const done = assert.async();
	const tool = new WebMcpTool({
		name: "add_item",
		description: "Add an item",
		inputSchema: { type: "object" },
		outputSchema: {
			type: "object",
			properties: { ok: { type: "boolean" } },
			required: ["ok"],
		},
		consequentialHint: true,
		execute: async () => ({ ok: true }),
	});

	await waitFor(() => registers.length === 1);
	assert.strictEqual(registers.length, 1);
	assert.strictEqual(registers[0].tool.name, "add_item");
	assert.deepEqual(registers[0].tool.outputSchema, {
		type: "object",
		properties: { ok: { type: "boolean" } },
		required: ["ok"],
	});
	assert.strictEqual(registers[0].tool.annotations?.consequentialHint, true);
	assert.ok(registers[0].options?.signal, "AbortSignal passed");
	assert.strictEqual(tool.isRegistered(), true);
	tool.destroy();
	assert.ok(aborted.includes("add_item"), "aborted on destroy");
	done();
});

QUnit.test("enabled=false does not register; enabling registers", async (assert) => {
	const done = assert.async();
	const tool = new WebMcpTool({
		name: "list_items",
		description: "List items",
		enabled: false,
		execute: async () => "x",
	});

	await waitForMicrotasks();
	assert.strictEqual(registers.length, 0);
	assert.strictEqual(tool.isRegistered(), false);

	tool.setEnabled(true);
	await waitFor(() => registers.length === 1);
	assert.strictEqual(registers.length, 1);
	assert.strictEqual(tool.isRegistered(), true);

	tool.setEnabled(false);
	await waitForMicrotasks();
	assert.ok(aborted.includes("list_items"));
	assert.strictEqual(tool.isRegistered(), false);
	tool.destroy();
	done();
});

QUnit.test("execute ref is used when invoke runs", async (assert) => {
	const done = assert.async();
	let calls = 0;
	const tool = new WebMcpTool({
		name: "echo",
		description: "Echo",
		execute: async (input: object) => {
			calls++;
			return `first:${(input as { v?: string }).v}`;
		},
	});

	await waitFor(() => registers.length === 1);
	const registeredExecute = registers[0].tool.execute as (
		input: object,
		options?: ToolExecuteCallbackOptions
	) => Promise<unknown>;
	const result1 = await registeredExecute({ v: "a" });
	assert.strictEqual(result1, "first:a");

	tool.setExecute(async (input: object) => {
		calls++;
		return `second:${(input as { v?: string }).v}`;
	});
	const result2 = await registeredExecute({ v: "b" });
	assert.strictEqual(result2, "second:b");
	assert.strictEqual(calls, 2);
	tool.destroy();
	done();
});

QUnit.test("forwards execution AbortSignal to the app execute handler", async (assert) => {
	const done = assert.async();
	const invocation = new AbortController();
	let seen: AbortSignal | undefined;
	const tool = new WebMcpTool({
		name: "slow_fetch",
		description: "Cancelable work",
		execute: async (_input: object, options?: ToolExecuteCallbackOptions) => {
			seen = options?.signal;
			return "ok";
		},
	});

	await waitFor(() => registers.length === 1);
	const registeredExecute = registers[0].tool.execute as (
		input: object,
		options?: ToolExecuteCallbackOptions
	) => Promise<unknown>;
	const result = await registeredExecute({}, { signal: invocation.signal });
	assert.strictEqual(result, "ok");
	assert.strictEqual(seen, invocation.signal, "execution signal forwarded");
	tool.destroy();
	done();
});

QUnit.test("addDependent + parent.destroy unregisters the tool", async (assert) => {
	const done = assert.async();
	const parent = new List("webmcp-dependent-host");
	const tool = new WebMcpTool({
		name: "child_tool",
		description: "Lifecycle via dependents",
		execute: async () => "ok",
	});
	parent.addDependent(tool);

	await waitFor(() => registers.length === 1);
	assert.strictEqual(tool.isRegistered(), true);

	parent.destroy();
	await waitForMicrotasks();
	assert.ok(aborted.includes("child_tool"), "registration aborted when parent destroyed");
	assert.strictEqual(tool.isRegistered(), false);
	done();
});

function waitForMicrotasks(): Promise<void> {
	return new Promise((resolve) => queueMicrotask(() => resolve()));
}

async function waitFor(predicate: () => boolean, maxMs = 2000): Promise<void> {
	const start = Date.now();
	while (!predicate()) {
		if (Date.now() - start > maxMs) {
			throw new Error("waitFor timeout");
		}
		await waitForMicrotasks();
		await new Promise((r) => setTimeout(r, 10));
	}
}
