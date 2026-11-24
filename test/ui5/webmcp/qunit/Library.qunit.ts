/*!
 * ${copyright}
 */
import WebMcp from "ui5/webmcp/WebMcp";
import WebMcpTool from "ui5/webmcp/WebMcpTool";

QUnit.module("Library surface");

QUnit.test("WebMcp.isSupported mirrors document.modelContext", (assert) => {
	const expected =
		typeof document !== "undefined" &&
		!!document.modelContext &&
		typeof document.modelContext.registerTool === "function";
	assert.strictEqual(WebMcp.isSupported(), expected);
	assert.strictEqual(WebMcpTool.isSupported(), expected);
});

QUnit.test("WebMcp schema helpers exist", (assert) => {
	assert.strictEqual(typeof WebMcp.schemaFromFields, "function");
	assert.strictEqual(typeof WebMcp.valuesFromFields, "function");
	assert.strictEqual(typeof WebMcp.applyValuesToFields, "function");
	assert.strictEqual(typeof WebMcp.resolveInputSchema, "function");
});

QUnit.test("WebMcp.resolveInputSchema accepts object or stringified JSON", (assert) => {
	const asObject = { type: "object", properties: { q: { type: "string" } } };
	assert.strictEqual(WebMcp.resolveInputSchema(asObject), asObject);
	assert.deepEqual(
		WebMcp.resolveInputSchema(JSON.stringify(asObject)),
		asObject
	);
	assert.strictEqual(WebMcp.resolveInputSchema(undefined), undefined);
	assert.strictEqual(WebMcp.resolveInputSchema(null), undefined);
});

QUnit.test("WebMcpTool can be constructed", (assert) => {
	const tool = new WebMcpTool({
		name: "smoke_tool",
		description: "Smoke test tool",
		enabled: false,
	});
	assert.strictEqual(tool.getName(), "smoke_tool");
	assert.strictEqual(tool.getDescription(), "Smoke test tool");
	assert.strictEqual(tool.getEnabled(), false);
	assert.strictEqual(tool.isRegistered(), false);
	tool.destroy();
});
