/*!
 * ${copyright}
 */

/**
 * Test Starter suite for OpenUI5 1.71 — relative page paths (no `ui5://` rewrite).
 * Prefer testsuite.qunit.ts on 1.108+.
 */
export default {
	name: "QUnit test suite for ui5.webmcp (legacy)",
	defaults: {
		// Relative to /test-resources (1.71 starter prepends that base).
		page: "ui5/webmcp/Test.qunit.html?testsuite={suite}&test={name}",
		qunit: {
			version: 2,
			timeout: 60000,
		},
		sinon: {
			version: 4,
		},
		ui5: {
			libs: "sap.m,sap.ui.core,ui5.webmcp",
			theme: "base",
			language: "en",
		},
	},
	tests: {
		// Suite lives under legacy/ — point at sibling qunit/ modules.
		"../qunit/Library": {
			title: "Library surface",
		},
		"../qunit/WebMcpTool": {
			title: "WebMcpTool registration lifecycle",
		},
		"../qunit/WebMcpSchema": {
			title: "WebMcp schemaFromFields helpers",
		},
	},
};
