/**
 * @ui5/ts-interface-generator types metadata `function` as `Function`.
 * Narrow WebMcpTool's execute accessors / settings to WebMcpExecuteFn
 * (exported from WebMcpTool.ts). Re-run after every interface generation
 * and after `ui5 build` (transpile `generateTsInterfaces` rewrites the file).
 *
 * Upstream wish: https://github.com/UI5/typescript/issues/406
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcGen = join(root, "src", "ui5", "webmcp", "WebMcpTool.gen.d.ts");
const distGen = join(
	root,
	"dist",
	"resources",
	"ui5",
	"webmcp",
	"WebMcpTool.gen.d.ts"
);
const distToolDts = join(
	root,
	"dist",
	"resources",
	"ui5",
	"webmcp",
	"WebMcpTool.d.ts"
);
const srcToolDts = join(root, "src", "ui5", "webmcp", "WebMcpTool.ts");

function patch(file) {
	let text = readFileSync(file, "utf8");
	const before = text;

	// Generator emits `{${string}}` (binding-string template), not `${string}`.
	text = text.replace(
		/execute\?: \(Function \| null\) \| PropertyBindingInfo \| `\{\$\{string\}\}`;/g,
		"execute?: (WebMcpExecuteFn | null) | PropertyBindingInfo | `{${string}}`;"
	);
	text = text.replace(
		/getExecute\(\): Function \| null;/g,
		"getExecute(): WebMcpExecuteFn | null;"
	);
	text = text.replace(
		/setExecute\(execute: Function \| null\): this;/g,
		"setExecute(execute: WebMcpExecuteFn | null): this;"
	);

	if (text === before) {
		if (!text.includes("WebMcpExecuteFn")) {
			console.error("patch-webmcptool-gen-types: no Function execute types found in", file);
			process.exit(1);
		}
		return false;
	}

	writeFileSync(file, text);
	return true;
}

const changed = patch(srcGen);
console.log(
	changed
		? "patch-webmcptool-gen-types: narrowed execute to WebMcpExecuteFn (src)"
		: "patch-webmcptool-gen-types: src already patched"
);

if (existsSync(distGen)) {
	copyFileSync(srcGen, distGen);
	console.log("patch-webmcptool-gen-types: synced gen.d.ts → dist");
}

// Ensure dist class .d.ts exports WebMcpExecuteFn (transpile emit from .ts).
if (existsSync(distToolDts) && existsSync(srcToolDts)) {
	const distText = readFileSync(distToolDts, "utf8");
	if (!distText.includes("export type WebMcpExecuteFn")) {
		console.warn(
			"patch-webmcptool-gen-types: dist WebMcpTool.d.ts missing exported WebMcpExecuteFn — rebuild may be stale"
		);
	}
}
