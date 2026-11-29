/*!
 * ${copyright}
 */

import {
	applyValuesToFields,
	schemaFromFields,
	valuesFromFields,
	type SchemaFromFieldsOptions,
	type WebMcpFieldMap,
} from "./schemaFromFields";

export type { SchemaFromFieldsOptions, WebMcpFieldMap };

/**
 * Small helpers around the browser WebMCP API for apps and playgrounds.
 * Prefer {@link WebMcpTool} for UI5 lifecycle-bound registration.
 *
 * @namespace ui5.webmcp
 */
export default class WebMcp {
	/**
	 * Returns true when `document.modelContext` is available (current WebMCP surface).
	 */
	public static isSupported(): boolean {
		return (
			typeof document !== "undefined" &&
			!!document.modelContext &&
			typeof document.modelContext.registerTool === "function"
		);
	}

	/**
	 * Returns the document ModelContext, or null when unsupported.
	 */
	public static getModelContext(): ModelContext | null {
		if (!WebMcp.isSupported()) {
			return null;
		}
		return document.modelContext ?? null;
	}

	/**
	 * Lists tools exposed to this document (same-origin by default).
	 */
	public static async getTools(
		options?: ModelContextGetToolOptions
	): Promise<Tool[]> {
		const ctx = WebMcp.getModelContext();
		if (!ctx) {
			return [];
		}
		return ctx.getTools(options);
	}

	/**
	 * Chrome 160+ / `webmcp-types` ≥ 0.2.1: tell agents tools are still registering.
	 * No-op when the method is missing on older browsers. {@link WebMcpTool} calls
	 * this around each `registerTool`; apps rarely need it directly.
	 */
	public static waitForToolsUntil(ready: Promise<unknown>): void {
		const ctx = WebMcp.getModelContext();
		if (!ctx || typeof ctx.waitForToolsUntil !== "function") {
			return;
		}
		try {
			const settled: Promise<void> = Promise.resolve(ready).then(
				(): void => undefined,
				(): void => undefined
			);
			ctx.waitForToolsUntil(settled);
		} catch {
			/* optional / older Chromium builds */
		}
	}

	/**
	 * Normalize `Tool.inputSchema` across Chrome versions.
	 *
	 * W3C PR #241 / Chrome 154.0.8014.0 briefly returned a JavaScript object (deep copy),
	 * then that runtime change was **temporarily reverted** (still `DOMString` in current
	 * builds). The object form is expected to ship again — this helper accepts both.
	 * `webmcp-types` ≥ 0.2 types the field as `object | null`.
	 *
	 * Registration via {@link WebMcpTool} always used an object — this helper is only
	 * for code that reads schemas back from `getTools()`.
	 */
	public static resolveInputSchema(
		inputSchema: object | string | null | undefined
	): object | undefined {
		if (inputSchema == null) {
			return undefined;
		}
		if (typeof inputSchema === "string") {
			return JSON.parse(inputSchema) as object;
		}
		return inputSchema;
	}

	/**
	 * Build a WebMCP `inputSchema` from named UI5 controls (Input, CheckBox, Select, …).
	 * Property names are the map keys — stable for LLM tool calls.
	 */
	public static schemaFromFields(
		fields: WebMcpFieldMap,
		options?: SchemaFromFieldsOptions
	): JsonSchema {
		return schemaFromFields(fields, options);
	}

	/**
	 * Read current values from named controls into a plain argument object.
	 */
	public static valuesFromFields(fields: WebMcpFieldMap): Record<string, unknown> {
		return valuesFromFields(fields);
	}

	/**
	 * Apply an argument object (e.g. agent tool input) onto named controls.
	 */
	public static applyValuesToFields(
		fields: WebMcpFieldMap,
		values: Record<string, unknown>
	): void {
		applyValuesToFields(fields, values);
	}
}
