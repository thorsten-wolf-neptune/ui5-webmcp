/*!
 * ${copyright}
 */

import Element from "sap/ui/core/Element";

/**
 * Cross-version Element lookup for schema helpers.
 * Prefers `ElementRegistry.get` (UI5 ≥ ~1.120); falls back to `Element.registry.get`.
 * Legacy FES bridge — remove when the advertised floor is modern-only.
 */

type ElementRegistryLike = {
	get: (id: string) => Element | undefined;
};

type Ui5Require = {
	require?: (name: string) => unknown;
	requireSync?: (name: string) => unknown;
};

function ui5(): Ui5Require | undefined {
	return (globalThis as { sap?: { ui?: Ui5Require } }).sap?.ui;
}

function loadElementRegistry(): ElementRegistryLike | undefined {
	const api = ui5();
	if (!api) {
		return undefined;
	}
	try {
		const loaded = api.require?.("sap/ui/core/ElementRegistry") as
			| ElementRegistryLike
			| undefined;
		if (loaded && typeof loaded.get === "function") {
			return loaded;
		}
	} catch {
		/* not on the module stack yet */
	}
	if (typeof api.requireSync === "function") {
		try {
			// ui5lint-disable-next-line no-deprecated-api -- sync-resolve ElementRegistry when not yet loaded
			const synced = api.requireSync("sap/ui/core/ElementRegistry") as ElementRegistryLike;
			if (synced && typeof synced.get === "function") {
				return synced;
			}
		} catch {
			/* ElementRegistry missing on older UI5 */
		}
	}
	return undefined;
}

/**
 * Resolve a UI5 Element by id across modern and legacy runtimes.
 */
export function getElementById(id: string): Element | undefined {
	if (!id) {
		return undefined;
	}

	const ElementRegistry = loadElementRegistry();
	if (ElementRegistry) {
		return ElementRegistry.get(id);
	}

	const ElementMod = Element as unknown as {
		registry?: { get: (id: string) => Element | undefined };
		getElementById?: (id: string) => Element | undefined;
	};

	if (ElementMod.registry && typeof ElementMod.registry.get === "function") {
		// ui5lint-disable-next-line no-deprecated-api -- legacy FES bridge; remove when floor rises
		return ElementMod.registry.get(id);
	}
	if (typeof ElementMod.getElementById === "function") {
		return ElementMod.getElementById(id);
	}

	return undefined;
}
