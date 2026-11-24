#!/usr/bin/env node
/**
 * Cross-platform `ui5 serve` for the QUnit matrix.
 * ui5-test-runner must start an npm script (not a bare `ui5` binary) so PATH works.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const version = process.env.UI5_VERSION;
if (!version) {
	console.error("UI5_VERSION is required (e.g. 1.148.11)");
	process.exit(1);
}

const require = createRequire(import.meta.url);
const ui5Pkg = dirname(require.resolve("@ui5/cli/package.json"));
const ui5Bin = join(ui5Pkg, "bin", "ui5.cjs");

const child = spawn(
	process.execPath,
	[
		ui5Bin,
		"serve",
		"--config",
		"ui5-matrix.yaml",
		"--port",
		"8090",
		"--framework-version",
		version,
	],
	{ stdio: "inherit", env: process.env }
);
child.on("exit", (code, signal) => {
	if (signal) {
		process.kill(process.pid, signal);
		return;
	}
	process.exit(code ?? 1);
});
