/*!
 * ${copyright}
 */
import Input from "sap/m/Input";
import CheckBox from "sap/m/CheckBox";
import Select from "sap/m/Select";
import Label from "sap/m/Label";
import Item from "sap/ui/core/Item";
import WebMcp from "ui5/webmcp/WebMcp";

QUnit.module("WebMcp schemaFromFields", {
	afterEach() {
		// Controls created in tests are destroyed explicitly.
	},
});

QUnit.test("Input string / number / email + required", (assert) => {
	const text = new Input({
		placeholder: "Todo text",
		required: true,
		maxLength: 50,
	});
	const amount = new Input({ type: "Number", value: "3" });
	const email = new Input({ type: "Email", placeholder: "User email" });

	const schema = WebMcp.schemaFromFields({ text, amount, email });
	assert.strictEqual(schema.type, "object");
	assert.strictEqual(schema.additionalProperties, false);
	assert.deepEqual(schema.required, ["text"]);

	assert.ok(schema.properties, "properties present");
	assert.strictEqual(schema.properties?.text.type, "string");
	assert.strictEqual(schema.properties?.text.maxLength, 50);
	assert.strictEqual(schema.properties?.text.description, "Todo text");
	assert.strictEqual(schema.properties?.amount.type, "number");
	assert.strictEqual(schema.properties?.email.type, "string");
	assert.strictEqual(schema.properties?.email.format, "email");

	text.destroy();
	amount.destroy();
	email.destroy();
});

QUnit.test("CheckBox boolean and Select enum", (assert) => {
	const urgent = new CheckBox({ text: "Mark as urgent", selected: true });
	const priority = new Select({
		items: [
			new Item({ key: "low", text: "Low" }),
			new Item({ key: "high", text: "High" }),
		],
		selectedKey: "low",
	});

	const schema = WebMcp.schemaFromFields({ urgent, priority });
	assert.ok(schema.properties, "properties present");
	assert.strictEqual(schema.properties?.urgent.type, "boolean");
	assert.strictEqual(schema.properties?.urgent.description, "Mark as urgent");
	assert.strictEqual(schema.properties?.priority.type, "string");
	assert.deepEqual(schema.properties?.priority.enum, ["low", "high"]);

	urgent.destroy();
	priority.destroy();
});

QUnit.test("explicit required overrides auto", (assert) => {
	const text = new Input({ required: true });
	const note = new Input();
	const schema = WebMcp.schemaFromFields(
		{ text, note },
		{ required: ["note"] }
	);
	assert.deepEqual(schema.required, ["note"]);
	text.destroy();
	note.destroy();
});

QUnit.test("ariaLabelledBy Label text becomes description", (assert) => {
	const label = new Label({ text: "Customer email" });
	const email = new Input({
		type: "Email",
		placeholder: "name@example.com",
		ariaLabelledBy: [label],
	});

	const schema = WebMcp.schemaFromFields({ email });
	assert.strictEqual(
		schema.properties?.email.description,
		"Customer email",
		"labelled-by wins over placeholder"
	);
	assert.strictEqual(schema.properties?.email.format, "email");

	email.destroy();
	label.destroy();
});

QUnit.test("valuesFromFields / applyValuesToFields round-trip", (assert) => {
	const text = new Input({ value: "Buy milk" });
	const urgent = new CheckBox({ selected: false });
	const priority = new Select({
		items: [
			new Item({ key: "low", text: "Low" }),
			new Item({ key: "high", text: "High" }),
		],
		selectedKey: "low",
	});
	const fields = { text, urgent, priority };

	assert.deepEqual(WebMcp.valuesFromFields(fields), {
		text: "Buy milk",
		urgent: false,
		priority: "low",
	});

	WebMcp.applyValuesToFields(fields, {
		text: "Ship demo",
		urgent: true,
		priority: "high",
	});

	assert.deepEqual(WebMcp.valuesFromFields(fields), {
		text: "Ship demo",
		urgent: true,
		priority: "high",
	});

	text.destroy();
	urgent.destroy();
	priority.destroy();
});
