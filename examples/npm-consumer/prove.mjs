/**
 * Prove ui5-webmcp is installable from the public npm registry and that
 * UI5 CLI recognizes it as library ui5.webmcp.
 *
 * Usage (from this folder):
 *   npm install
 *   npm run prove
 *
 * Optional: SPEC=ui5-webmcp@next npm install && npm run prove
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

function fail(msg) {
	console.error("FAIL:", msg);
	process.exit(1);
}

function ok(msg) {
	console.log("OK:", msg);
}

const pkgJsonPath = join(__dirname, "node_modules", "ui5-webmcp", "package.json");
if (!existsSync(pkgJsonPath)) {
	fail("node_modules/ui5-webmcp missing — run npm install first");
}

const installed = JSON.parse(readFileSync(pkgJsonPath, "utf8"));
ok(`installed ui5-webmcp@${installed.version}`);

const ui5Yaml = join(__dirname, "node_modules", "ui5-webmcp", "ui5.yaml");
if (!existsSync(ui5Yaml)) {
	fail("packaged ui5.yaml missing — consumers need it for UI5 CLI");
}
ok("packaged ui5.yaml present");

const libraryJs = join(
	__dirname,
	"node_modules",
	"ui5-webmcp",
	"dist",
	"resources",
	"ui5",
	"webmcp",
	"library.js"
);
if (!existsSync(libraryJs)) {
	fail("dist/resources/ui5/webmcp/library.js missing");
}
ok("library.js present under dist/resources");

const ui5Pkg = dirname(require.resolve("@ui5/cli/package.json"));
const ui5Bin = join(ui5Pkg, "bin", "ui5.cjs");
const tree = spawnSync(process.execPath, [ui5Bin, "tree"], {
	cwd: __dirname,
	encoding: "utf8",
	env: process.env
});
if (tree.status !== 0) {
	console.error(tree.stdout);
	console.error(tree.stderr);
	fail(`ui5 tree exited ${tree.status}`);
}

const out = `${tree.stdout}\n${tree.stderr}`;
if (!/ui5\.webmcp/.test(out)) {
	console.error(out);
	fail("ui5 tree did not list ui5.webmcp");
}
ok("ui5 tree lists ui5.webmcp");

console.log("\n--- ui5 tree (excerpt) ---\n");
for (const line of out.split(/\r?\n/)) {
	if (/ui5\.webmcp|npm\.consumer|sap\.ui\.core|Dependencies/.test(line)) {
		console.log(line);
	}
}

console.log("\nPASS: npm-installed ui5-webmcp resolves as a UI5 library.");
