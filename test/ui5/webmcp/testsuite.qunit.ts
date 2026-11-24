/*!
 * ${copyright}
 */

/**
 * UI5 Test Starter suite for WebMCP library unit tests (modern UI5 / Test Starter).
 *
 * Open via: /test-resources/ui5/webmcp/testsuite.qunit.html
 * Legacy (≤1.71): testsuite-legacy.qunit.html
 *
 * Playgrounds (manual comparison):
 * - index.html — landing / comparison
 * - manual/ManualVanilla.html — raw document.modelContext
 * - library-ts/LibraryProgrammatic.html — WebMcpTool + dependents
 * - library-mvc/index.html — XML view + controller
 */
export default {
	name: "QUnit test suite for ui5.webmcp",
	defaults: {
		page: "test-resources/ui5/webmcp/Test.qunit.html?testsuite={suite}&test={name}",
		qunit: {
			version: 2,
			timeout: 60000,
		},
		sinon: {
			version: 4,
		},
		ui5: {
			libs: "sap.m,sap.ui.core,ui5.webmcp",
			// base ships with sap.ui.core — works across the LTS matrix without themelib_sap_horizon
			theme: "base",
			language: "en",
		},
	},
	tests: {
		"qunit/Library": {
			title: "Library surface",
		},
		"qunit/WebMcpTool": {
			title: "WebMcpTool registration lifecycle",
		},
		"qunit/WebMcpSchema": {
			title: "WebMcp schemaFromFields helpers",
		},
	},
};
