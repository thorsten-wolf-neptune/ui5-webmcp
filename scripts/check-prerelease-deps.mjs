#!/usr/bin/env node
/**
 * Stable-release safety guard.
 * Fails when channel is "latest" and any runtime dependency has a SemVer pre-release.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const PRERELEASE_MARKERS = ["-next.", "-alpha.", "-beta.", "-rc."];

const channelArg = (process.argv[2] ?? "").trim().toLowerCase();
const isStableChannel = channelArg === "" || channelArg === "latest";

if (!isStableChannel) {
	console.log(
		`[check-prerelease-deps] channel="${channelArg}" is a pre-release channel; skipping guard.`,
	);
	process.exit(0);
}

const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8"));
const deps = pkg.dependencies ?? {};
const offenders = Object.entries(deps).filter(([, version]) =>
	PRERELEASE_MARKERS.some((marker) => String(version).includes(marker)),
);

if (offenders.length > 0) {
	console.error(
		"[check-prerelease-deps] Stable release blocked: pre-release runtime dependencies found:",
	);
	for (const [name, version] of offenders) {
		console.error(`  - ${name}@${version}`);
	}
	process.exit(1);
}

console.log("[check-prerelease-deps] OK — no pre-release runtime dependencies.");
