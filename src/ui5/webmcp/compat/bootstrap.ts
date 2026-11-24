/*!
 * ${copyright}
 */

import Core from "sap/ui/core/Core";

/**
 * Dual library bootstrap: modern `Lib.init({ apiVersion: 2 })` first,
 * legacy `Core.initLibrary` when `sap/ui/core/Lib` is unavailable (older FES).
 *
 * Intentionally avoids a static import of `Lib` so AMD loaders on pre-1.118
 * UI5 do not fail resolving a missing module. Remove this helper when the
 * advertised floor rises to a Lib-only world.
 */

export type LibraryInitInfo = {
	name: string;
	version: string;
	dependencies: string[];
	types: string[];
	interfaces: string[];
	controls: string[];
	elements: string[];
	noLibraryCSS?: boolean;
};

type LibLike = {
	init: (info: LibraryInitInfo & { apiVersion: 2 }) => Record<string, unknown>;
};

type CoreLike = {
	initLibrary?: (info: LibraryInitInfo) => Record<string, unknown>;
};

type Ui5Require = {
	require?: (name: string) => unknown;
	requireSync?: (name: string) => unknown;
	getCore?: () => CoreLike;
};

function ui5(): Ui5Require | undefined {
	return (globalThis as { sap?: { ui?: Ui5Require } }).sap?.ui;
}

function loadLib(): LibLike | undefined {
	const api = ui5();
	if (!api) {
		return undefined;
	}
	try {
		const loaded = api.require?.("sap/ui/core/Lib") as LibLike | undefined;
		if (loaded && typeof loaded.init === "function") {
			return loaded;
		}
	} catch {
		/* not on the module stack yet */
	}
	if (typeof api.requireSync === "function") {
		try {
			// ui5lint-disable-next-line no-deprecated-api -- sync-resolve Lib when not yet loaded; legacy FES bridge
			const synced = api.requireSync("sap/ui/core/Lib") as LibLike;
			if (synced && typeof synced.init === "function") {
				return synced;
			}
		} catch {
			/* Lib module missing on older UI5 */
		}
	}
	return undefined;
}

/**
 * Initialize the UI5 library using the best available Core API.
 */
export function initLibrary(info: LibraryInitInfo): Record<string, unknown> {
	const Lib = loadLib();
	if (Lib) {
		return Lib.init({
			apiVersion: 2,
			...info,
		});
	}

	const coreMod = Core as unknown as CoreLike;
	if (typeof coreMod.initLibrary === "function") {
		// ui5lint-disable-next-line no-deprecated-api -- legacy FES bridge; remove when floor rises
		return coreMod.initLibrary(info);
	}

	const singleton = ui5()?.getCore?.();
	if (singleton && typeof singleton.initLibrary === "function") {
		// ui5lint-disable-next-line no-deprecated-api -- legacy FES bridge; remove when floor rises
		return singleton.initLibrary(info);
	}

	throw new Error(
		"ui5.webmcp: neither sap/ui/core/Lib.init nor Core.initLibrary is available"
	);
}
