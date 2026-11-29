/**
 * Library helpers layered on official [`webmcp-types`](https://www.npmjs.com/package/webmcp-types)
 * (`document.modelContext` / `WebMCP.*`). Keep `webmcp-types` on **latest** — this library’s
 * compatibility surface is the WebMCP IDL; Dependabot bumps it daily on `next`.
 *
 * @see https://github.com/webmachinelearning/webmcp-types
 * @see https://webmachinelearning.github.io/webmcp/
 */

/**
 * JSON Schema subset for richer `inputSchema` / `outputSchema` IntelliSense.
 * Official `webmcp-types` still types those fields as `object` at runtime; ≥ 0.2.1
 * also infers execute I/O when schemas are written as `const` literals.
 */
type JsonSchemaTypeName =
	| "object"
	| "array"
	| "string"
	| "number"
	| "integer"
	| "boolean"
	| "null";

interface JsonSchema {
	$schema?: string;
	$id?: string;
	$ref?: string;
	$defs?: Record<string, JsonSchema>;
	definitions?: Record<string, JsonSchema>;
	title?: string;
	/** Human + LLM guidance for this node (strongly recommended on every property). */
	description?: string;
	type?: JsonSchemaTypeName | JsonSchemaTypeName[];
	properties?: Record<string, JsonSchema>;
	required?: string[];
	additionalProperties?: boolean | JsonSchema;
	items?: JsonSchema | JsonSchema[];
	minItems?: number;
	maxItems?: number;
	uniqueItems?: boolean;
	/** Closed set of allowed values — best way to steer an LLM away from free text. */
	enum?: ReadonlyArray<string | number | boolean | null>;
	const?: string | number | boolean | null;
	default?: unknown;
	/** Few-shot style hints for agents (JSON Schema `examples`). */
	examples?: unknown[];
	minimum?: number;
	maximum?: number;
	exclusiveMinimum?: number;
	exclusiveMaximum?: number;
	minLength?: number;
	maxLength?: number;
	pattern?: string;
	format?: string;
	anyOf?: JsonSchema[];
	oneOf?: JsonSchema[];
	allOf?: JsonSchema[];
	not?: JsonSchema;
	[key: string]: unknown;
}

/** Convenience aliases for app/demo code (names match `webmcp-types` / `WebMCP.*`). */
type ModelContext = WebMCP.ModelContext;
type ModelContextTool = WebMCP.ModelContextTool;
type ModelContextRegisterToolOptions = WebMCP.ModelContextRegisterToolOptions;
type ModelContextGetToolOptions = WebMCP.ModelContextGetToolOptions;
type ModelContextExecuteToolOptions = WebMCP.ModelContextExecuteToolOptions;
/** Discovered tool snapshot from `getTools()` / `executeTool()` (`webmcp-types` ≥ 0.2). */
type Tool = WebMCP.Tool;
type ToolAnnotations = WebMCP.ToolAnnotations;
type ToolExecuteCallbackOptions = WebMCP.ToolExecuteCallbackOptions;

interface Navigator {
	/** Legacy / early preview surface; prefer `document.modelContext`. */
	readonly modelContext?: WebMCP.ModelContext;
}
