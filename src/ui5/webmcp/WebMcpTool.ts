/*!
 * ${copyright}
 */

import Element, { MetadataOptions } from "sap/ui/core/Element";
import Log from "sap/base/Log";
import WebMcp from "./WebMcp";

/**
 * App `execute` handler. Chrome 153.0.8009.0+ always passes `{ signal }` as the
 * second argument (execution cancel — not the registerTool unregister signal).
 * One-argument handlers remain valid.
 *
 * Exported so consumers get IntelliSense beyond the generic `Function` that
 * `@ui5/ts-interface-generator` emits for metadata `type: "function"`
 * (see UI5/typescript#406; narrowed again in `WebMcpTool.gen.d.ts` via
 * `scripts/patch-webmcptool-gen-types.mjs`).
 */
export type WebMcpExecuteFn = (
	input: object,
	options?: ToolExecuteCallbackOptions
) => Promise<unknown>;

const LOG_COMPONENT = "ui5.webmcp.WebMcpTool";

/**
 * Non-visual UI5 Element that registers a WebMCP tool on `document.modelContext`
 * for the lifetime of this Element (typically as a Control `dependent`).
 *
 * Flow:
 * 1. Property changes call `_scheduleRegistration` (batched via `queueMicrotask`).
 * 2. `_refreshRegistration` aborts any prior registration, then `registerTool`.
 * 3. `_registrationGeneration` ignores stale async results if a newer refresh started.
 * 4. Destroy / `enabled=false` aborts via `AbortController` → browser drops the tool.
 *
 * @namespace ui5.webmcp
 * @name ui5.webmcp.WebMcpTool
 * @extends {sap.ui.core.Element}
 */
export default class WebMcpTool extends Element {
	constructor(idOrSettings?: string | $WebMcpToolSettings);
	constructor(id?: string, settings?: $WebMcpToolSettings);
	constructor(id?: string, settings?: $WebMcpToolSettings) {
		super(id, settings);
	}

	/** Aborts the active `registerTool` (unregister). */
	private _abortController: AbortController | null = null;
	/** Live execute handler (avoids re-register when only `execute` changes). */
	private _executeFn: WebMcpExecuteFn | null = null;
	private _registered = false;
	/**
	 * Bumps on every refresh. After `await registerTool`, ignore the result if a
	 * newer refresh already started (stale generation).
	 */
	private _registrationGeneration = 0;
	/** True while a microtask is queued to coalesce property bursts. */
	private _registrationQueued = false;

	static readonly metadata: MetadataOptions = {
		library: "ui5.webmcp",
		properties: {
			name: { type: "string", defaultValue: "" },
			title: { type: "string", defaultValue: "" },
			description: { type: "string", defaultValue: "" },
			inputSchema: { type: "object", defaultValue: null },
			/**
			 * Optional JSON Schema for structured tool results (`webmcp-types` ≥ 0.2).
			 * Omit for plain / free-form return values.
			 */
			outputSchema: { type: "object", defaultValue: null },
			execute: { type: "function", defaultValue: null, bindable: false },
			readOnlyHint: { type: "boolean", defaultValue: false },
			untrustedContentHint: { type: "boolean", defaultValue: false },
			/**
			 * Significant / hard-to-reverse side effects (booking, payments, …).
			 */
			consequentialHint: { type: "boolean", defaultValue: false },
			/**
			 * Tool is meant for developer/debug tooling rather than end users.
			 */
			debuggingHint: { type: "boolean", defaultValue: false },
			/**
			 * Secure origins this tool is exposed to (cross-origin), e.g. `["https://partner.example"]`.
			 */
			exposedTo: { type: "object", defaultValue: null },
			enabled: { type: "boolean", defaultValue: true },
			/**
			 * When true, writes register / execute / unregister messages via `sap/base/Log`
			 * (browser console filter: ui5.webmcp.WebMcpTool).
			 */
			debug: { type: "boolean", defaultValue: false },
		},
		events: {
			registered: {},
			unregistered: {},
			/**
			 * Fired after a successful tool invocation (property `execute` is the handler).
			 */
			executed: {
				parameters: {
					input: { type: "object" },
					result: { type: "any" },
				},
			},
			executeFailed: {
				parameters: {
					input: { type: "object" },
					error: { type: "any" },
				},
			},
		},
	};

	public static isSupported(): boolean {
		return WebMcp.isSupported();
	}

	public init(): void {
		super.init();
		const execute = this.getExecute();
		if (execute) {
			this._executeFn = execute;
		}
		this._scheduleRegistration();
	}

	public exit(): void {
		this._abortRegistration();
		super.exit();
	}

	public isRegistered(): boolean {
		return this._registered;
	}

	// --- property setters (tool dictionary → re-register; execute alone does not) ---

	public setExecute(fn: WebMcpExecuteFn | null): this {
		this.setProperty("execute", fn, true);
		this._executeFn = fn;
		return this;
	}

	public setEnabled(enabled: boolean): this {
		return this._setToolProperty("enabled", enabled);
	}

	public setName(name: string): this {
		return this._setToolProperty("name", name);
	}

	public setTitle(title: string): this {
		return this._setToolProperty("title", title);
	}

	public setDescription(description: string): this {
		return this._setToolProperty("description", description);
	}

	public setInputSchema(schema: JsonSchema | null): this {
		return this._setToolProperty("inputSchema", schema);
	}

	public setOutputSchema(schema: JsonSchema | null): this {
		return this._setToolProperty("outputSchema", schema);
	}

	public setReadOnlyHint(hint: boolean): this {
		return this._setToolProperty("readOnlyHint", hint);
	}

	public setUntrustedContentHint(hint: boolean): this {
		return this._setToolProperty("untrustedContentHint", hint);
	}

	public setConsequentialHint(hint: boolean): this {
		return this._setToolProperty("consequentialHint", hint);
	}

	public setDebuggingHint(hint: boolean): this {
		return this._setToolProperty("debuggingHint", hint);
	}

	public setExposedTo(origins: string[] | null): this {
		return this._setToolProperty("exposedTo", origins);
	}

	private _setToolProperty(name: string, value: unknown): this {
		this.setProperty(name, value);
		this._scheduleRegistration();
		return this;
	}

	// --- registration lifecycle ---

	/**
	 * Batch many property writes (constructor / XML) into one browser register.
	 */
	private _scheduleRegistration(): void {
		if (this._registrationQueued) {
			return;
		}
		this._registrationQueued = true;
		queueMicrotask(() => {
			this._registrationQueued = false;
			void this._refreshRegistration();
		});
	}

	/** Abort in-flight / active registration so the browser drops the tool. */
	private _abortRegistration(): void {
		const wasRegistered = this._registered;
		const name = this.getName();
		if (this._abortController) {
			this._abortController.abort();
			this._abortController = null;
		}
		this._registered = false;
		if (wasRegistered) {
			this._debugLog("info", `Unregistered tool "${name}"`);
			this.fireUnregistered();
		}
	}

	private _isCurrentGeneration(generation: number): boolean {
		return generation === this._registrationGeneration;
	}

	/**
	 * Tear down any current registration, then register again from current properties.
	 */
	private async _refreshRegistration(): Promise<void> {
		const generation = ++this._registrationGeneration;
		this._abortRegistration();

		if (!this.getEnabled()) {
			this._debugLog("info", "Skip register (enabled=false)");
			return;
		}
		if (!WebMcpTool.isSupported()) {
			this._debugLog(
				"warning",
				"Skip register (document.modelContext unavailable)"
			);
			return;
		}

		const name = this.getName();
		const description = this.getDescription();
		if (!name || !description) {
			this._debugLog(
				"warning",
				"Skip register (name and description are required)"
			);
			return;
		}

		const modelContext = document.modelContext;
		if (!modelContext) {
			return;
		}

		const controller = new AbortController();
		this._abortController = controller;

		const tool = this._buildToolDescriptor();
		const options: ModelContextRegisterToolOptions = {
			signal: controller.signal,
		};
		const exposedTo = this.getExposedTo();
		if (Array.isArray(exposedTo) && exposedTo.length > 0) {
			options.exposedTo = exposedTo as string[];
		}

		await this._registerWithBrowser(modelContext, tool, options, generation);
	}

	private _buildToolDescriptor(): ModelContextTool {
		const annotations: ToolAnnotations = {
			readOnlyHint: this.getReadOnlyHint(),
			untrustedContentHint: this.getUntrustedContentHint(),
		};
		if (this.getConsequentialHint()) {
			annotations.consequentialHint = true;
		}
		if (this.getDebuggingHint()) {
			annotations.debugging = true;
		}

		const tool: ModelContextTool = {
			name: this.getName(),
			description: this.getDescription(),
			execute: async (
				input: object,
				options: ToolExecuteCallbackOptions
			) => this._runExecute(input, options),
			annotations,
		};

		const title = this.getTitle();
		if (title) {
			tool.title = title;
		}
		const inputSchema = this.getInputSchema() as JsonSchema | null;
		if (inputSchema) {
			tool.inputSchema = inputSchema;
		}
		const outputSchema = this.getOutputSchema() as JsonSchema | null;
		if (outputSchema) {
			tool.outputSchema = outputSchema;
		}
		return tool;
	}

	private async _registerWithBrowser(
		modelContext: ModelContext,
		tool: ModelContextTool,
		options: ModelContextRegisterToolOptions,
		generation: number
	): Promise<void> {
		const name = tool.name;

		// Chrome 160+: agents wait while registerTool is in flight.
		let releaseGate: (() => void) | undefined;
		const gate = new Promise<void>((resolve) => {
			releaseGate = resolve;
		});
		WebMcp.waitForToolsUntil(gate);

		this._debugLog("info", `Registering tool "${name}"…`);

		try {
			await modelContext.registerTool(tool, options);
			if (
				!this._isCurrentGeneration(generation) ||
				options.signal?.aborted
			) {
				return;
			}
			this._markRegistered(name);
		} catch (error) {
			if (
				!this._isCurrentGeneration(generation) ||
				options.signal?.aborted
			) {
				return;
			}
			await this._retryRegisterIfDuplicate(
				modelContext,
				tool,
				options,
				generation,
				error
			);
		} finally {
			releaseGate?.();
		}
	}

	/**
	 * If abort of the previous name is still settling, the browser may report
	 * "already registered". Wait one microtask and try once more.
	 */
	private async _retryRegisterIfDuplicate(
		modelContext: ModelContext,
		tool: ModelContextTool,
		options: ModelContextRegisterToolOptions,
		generation: number,
		error: unknown
	): Promise<void> {
		const name = tool.name;
		const message = errorMessage(error);
		if (!/InvalidStateError|already registered|duplicate/i.test(message)) {
			this._debugLog("error", `Failed to register tool "${name}"`, error);
			return;
		}

		this._debugLog(
			"warning",
			`Duplicate name for "${name}", retrying once…`
		);
		await new Promise<void>((resolve) => queueMicrotask(resolve));

		if (!this._isCurrentGeneration(generation) || !this.getEnabled()) {
			return;
		}

		try {
			const retryController = new AbortController();
			this._abortController = retryController;
			options.signal = retryController.signal;
			await modelContext.registerTool(tool, options);
			if (
				this._isCurrentGeneration(generation) &&
				!retryController.signal.aborted
			) {
				this._markRegistered(name, true);
			}
		} catch (retryError) {
			this._debugLog(
				"error",
				`Failed to register tool "${name}"`,
				retryError
			);
		}
	}

	private _markRegistered(name: string, retried = false): void {
		this._registered = true;
		this._debugLog(
			"info",
			retried ? `Registered tool "${name}" (retry)` : `Registered tool "${name}"`
		);
		this.fireRegistered();
	}

	// --- execute ---

	private async _runExecute(
		input: object,
		options?: ToolExecuteCallbackOptions
	): Promise<unknown> {
		const name = this.getName();
		const fn = this._executeFn ?? this.getExecute();
		if (!fn) {
			const error = new Error(
				`WebMcpTool "${name}" has no execute handler`
			);
			this._debugLog("error", `Execute failed for "${name}"`, error);
			this.fireExecuteFailed({ input, error });
			throw error;
		}
		this._debugLog("info", `Executing tool "${name}"`, input);
		try {
			// `.call` is typed as `any` in lib.es5; narrow before assign.
			const result: unknown = await Promise.resolve(
				fn.call(this, input, options) as unknown
			);
			this._debugLog("info", `Executed tool "${name}"`, { input, result });
			this.fireExecuted({ input, result });
			return result;
		} catch (error: unknown) {
			this._debugLog("error", `Execute failed for "${name}"`, {
				input,
				error,
			});
			this.fireExecuteFailed({ input, error });
			throw error;
		}
	}

	// --- logging ---

	private _debugLog(
		level: "info" | "warning" | "error",
		message: string,
		details?: unknown
	): void {
		if (!this.getDebug()) {
			return;
		}
		const detailsText =
			details === undefined
				? undefined
				: typeof details === "string"
					? details
					: safeJson(details);
		if (level === "info") {
			Log.info(message, detailsText, LOG_COMPONENT);
		} else if (level === "warning") {
			Log.warning(message, detailsText, LOG_COMPONENT);
		} else {
			Log.error(message, detailsText, LOG_COMPONENT);
		}
	}
}

function errorMessage(error: unknown): string {
	if (error instanceof Error) {
		return error.message;
	}
	if (typeof error === "string") {
		return error;
	}
	return "registerTool failed";
}

function safeJson(value: unknown): string {
	try {
		return JSON.stringify(value);
	} catch {
		if (typeof value === "string") {
			return value;
		}
		if (value instanceof Error) {
			return value.message;
		}
		return "[unserializable]";
	}
}
