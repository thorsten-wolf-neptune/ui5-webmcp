#!/usr/bin/env node
/**
 * Run QUnit against an OpenUI5 framework version matrix.
 * Override with UI5_MATRIX="1.71.82,1.136.22" or a single UI5_VERSION.
 *
 * Uses `ui5 serve --framework-version` so ui5-dev.yaml / matrix config stay on the pin.
 */
import { spawn } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

/** Latest OpenUI5 npm patches for each major FES / cloud LTS line. */
const DEFAULT_MATRIX = [
	"1.71.82", // FES 6.0
	"1.84.59", // FES 2020
	"1.96.49", // FES 2021
	"1.108.55", // FES 2022
	"1.120.51", // FES 2023
	"1.136.22", // FES 2025
	"1.148.11", // cloud LTS (ui5-dev.yaml pin)
];

function resolveMatrix() {
	if (process.env.UI5_VERSION) {
		return [process.env.UI5_VERSION];
	}
	if (process.env.UI5_MATRIX) {
		return process.env.UI5_MATRIX.split(",").map((v) => v.trim()).filter(Boolean);
	}
	return DEFAULT_MATRIX;
}

function suiteUrl(version) {
	// Pre-1.96 Test Starter needs the legacy suite page paths.
	// Do not use parseFloat: parseFloat("1.108.38") === 1.108.
	return /^1\.(71|84)(\.|$)/.test(version)
		? "http://localhost:8090/test-resources/ui5/webmcp/legacy/testsuite.qunit.html"
		: "http://localhost:8090/test-resources/ui5/webmcp/testsuite.qunit.html";
}

function run(version) {
	return new Promise((resolve, reject) => {
		console.log(`\n=== QUnit @ OpenUI5 ${version} ===\n`);
		const configPath = join(tmpdir(), `ui5-webmcp-matrix-${version}.json`);
		const url = suiteUrl(version);
		writeFileSync(
			configPath,
			JSON.stringify(
				{
					// Must be an npm script name — bare `ui5` is not on PATH in CI/Windows.
					start: "start:matrix",
					startWaitUrl: url,
					port: 8091,
					url,
					startTimeout: "300s",
					ci: true,
					driver: "puppeteer",
					browserOptions: {
						args: ["--no-sandbox", "--disable-dev-shm-usage"],
					},
				},
				null,
				2
			)
		);
		const child = spawn("npx", ["ui5-test-runner", "--config", configPath], {
			stdio: "inherit",
			shell: true,
			env: { ...process.env, UI5_VERSION: version },
		});
		child.on("exit", (code) => {
			try {
				unlinkSync(configPath);
			} catch {
				/* ignore */
			}
			if (code === 0) {
				resolve();
			} else {
				reject(new Error(`QUnit failed on OpenUI5 ${version} (exit ${code})`));
			}
		});
	});
}

const matrix = resolveMatrix();
console.log(`UI5 QUnit matrix: ${matrix.join(", ")}`);

for (const version of matrix) {
	await run(version);
}

console.log("\nAll matrix versions passed.");
