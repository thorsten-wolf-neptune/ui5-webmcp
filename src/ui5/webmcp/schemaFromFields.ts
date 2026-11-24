/*!
 * ${copyright}
 */

import Control from "sap/ui/core/Control";
import ManagedObject from "sap/ui/base/ManagedObject";
import Item from "sap/ui/core/Item";
import { getElementById } from "./compat/elementLookup";

/** Map of schema property names → UI5 controls. */
export type WebMcpFieldMap = Record<string, Control>;

export type SchemaFromFieldsOptions = {
	/**
	 * Explicit required property names. When omitted, required is inferred
	 * from control flags (e.g. `sap.m.Input#getRequired`).
	 */
	required?: string[];
	/** Default `false` — agents should only pass known fields. */
	additionalProperties?: boolean;
};

type AnyManaged = ManagedObject & Record<string, unknown>;

function controlName(control: Control): string {
	return control.getMetadata().getName();
}

function asAny(obj: ManagedObject): AnyManaged {
	return obj as AnyManaged;
}

function callOptional<T>(
	obj: ManagedObject,
	method: string,
	...args: unknown[]
): T | undefined {
	const fn = asAny(obj)[method];
	if (typeof fn !== "function") {
		return undefined;
	}
	return (fn as (...a: unknown[]) => T).apply(obj, args);
}

function toInputString(value: unknown): string {
	if (value == null) {
		return "";
	}
	if (typeof value === "string") {
		return value;
	}
	if (typeof value === "number" || typeof value === "boolean") {
		return String(value);
	}
	try {
		return JSON.stringify(value);
	} catch {
		return "";
	}
}

function firstNonEmpty(...values: Array<string | null | undefined>): string | undefined {
	for (const value of values) {
		if (typeof value === "string" && value.trim()) {
			return value.trim();
		}
	}
	return undefined;
}

/**
 * Resolve UI5 `ariaLabelledBy` association targets to visible label text.
 *
 * Why this (and not broad ARIA/WCAG scraping):
 * - `ariaLabelledBy` is an intentional UI5 association to Label/text — stable field meaning.
 * - `ariaDescribedBy` is usually help/error copy and often value-state dependent → skip for schemas.
 * - Raw DOM `aria-*` attributes are render-time and fight the UI5 model.
 * - `getAccessibilityInfo().description` often includes the *current value* → bad for tool schemas.
 */
function labelledByText(control: Control): string | undefined {
	const ids = callOptional<string[]>(control, "getAriaLabelledBy") || [];
	const parts: string[] = [];
	for (const id of ids) {
		const el = getElementById(id);
		if (!el) {
			continue;
		}
		const text = firstNonEmpty(
			callOptional<string>(el, "getText"),
			callOptional<string>(el, "getTooltip_AsString")
		);
		if (text) {
			parts.push(text);
		}
	}
	return parts.length ? parts.join(" — ") : undefined;
}

function descriptionFromControl(control: Control): string | undefined {
	const labelledBy = labelledByText(control);
	const tooltip = callOptional<string>(control, "getTooltip_AsString");
	const placeholder = callOptional<string>(control, "getPlaceholder");
	const text = callOptional<string>(control, "getText");
	const customOn = callOptional<string>(control, "getCustomTextOn");
	const customOff = callOptional<string>(control, "getCustomTextOff");
	const switchHint =
		customOn || customOff
			? `Switch (${customOff || "off"} / ${customOn || "on"})`
			: undefined;
	// Prefer explicit a11y label association over placeholder (placeholder is a hint, not the name).
	return firstNonEmpty(labelledBy, tooltip, placeholder, text, switchHint);
}

function listItemKeys(control: Control): string[] {
	const items = callOptional<Item[]>(control, "getItems") || [];
	const keys: string[] = [];
	for (const item of items) {
		const key = callOptional<string>(item, "getKey");
		const text = callOptional<string>(item, "getText");
		const value = firstNonEmpty(key, text);
		if (value) {
			keys.push(value);
		}
	}
	return keys;
}

function radioGroupKeys(control: Control): string[] {
	const buttons = callOptional<Control[]>(control, "getButtons") || [];
	const keys: string[] = [];
	for (const button of buttons) {
		const key = callOptional<string>(button, "getKey");
		const text = callOptional<string>(button, "getText");
		const value = firstNonEmpty(key, text);
		if (value) {
			keys.push(value);
		}
	}
	return keys;
}

function isRequiredControl(control: Control): boolean {
	const required = callOptional<boolean>(control, "getRequired");
	return required === true;
}

function schemaForControl(control: Control): JsonSchema {
	const name = controlName(control);
	const description = descriptionFromControl(control);
	const base: JsonSchema = {};
	if (description) {
		base.description = description;
	}

	switch (name) {
		case "sap.m.Input": {
			const inputType = String(callOptional<string>(control, "getType") || "Text");
			const maxLength = callOptional<number>(control, "getMaxLength");
			if (inputType === "Number") {
				base.type = "number";
			} else {
				base.type = "string";
				if (inputType === "Email") {
					base.format = "email";
				} else if (inputType === "Url") {
					base.format = "uri";
				} else if (inputType === "Tel") {
					base.format = "tel";
				}
				if (typeof maxLength === "number" && maxLength > 0) {
					base.maxLength = maxLength;
				}
			}
			return base;
		}
		case "sap.m.TextArea": {
			base.type = "string";
			const maxLength = callOptional<number>(control, "getMaxLength");
			if (typeof maxLength === "number" && maxLength > 0) {
				base.maxLength = maxLength;
			}
			return base;
		}
		case "sap.m.CheckBox": {
			base.type = "boolean";
			return base;
		}
		case "sap.m.Switch": {
			base.type = "boolean";
			return base;
		}
		case "sap.m.Select":
		case "sap.m.ComboBox": {
			base.type = "string";
			const keys = listItemKeys(control);
			if (keys.length) {
				base.enum = keys;
			}
			return base;
		}
		case "sap.m.MultiComboBox": {
			const keys = listItemKeys(control);
			base.type = "array";
			base.items = keys.length
				? { type: "string", enum: keys }
				: { type: "string" };
			return base;
		}
		case "sap.m.RadioButtonGroup": {
			base.type = "string";
			const keys = radioGroupKeys(control);
			if (keys.length) {
				base.enum = keys;
			}
			return base;
		}
		case "sap.m.DatePicker": {
			base.type = "string";
			base.format = "date";
			return base;
		}
		case "sap.m.DateTimePicker": {
			base.type = "string";
			base.format = "date-time";
			return base;
		}
		case "sap.m.TimePicker": {
			base.type = "string";
			return base;
		}
		case "sap.m.StepInput":
		case "sap.m.Slider": {
			base.type = "number";
			const min = callOptional<number>(control, "getMin");
			const max = callOptional<number>(control, "getMax");
			if (typeof min === "number") {
				base.minimum = min;
			}
			if (typeof max === "number") {
				base.maximum = max;
			}
			return base;
		}
		default: {
			base.type = "string";
			base.description = firstNonEmpty(
				description,
				`Unsupported control ${name}; treated as string`
			);
			return base;
		}
	}
}

/**
 * Build a JSON Schema object from a map of named UI5 controls.
 * Schema property names are the map keys (stable for LLM tool calls).
 */
export function schemaFromFields(
	fields: WebMcpFieldMap,
	options: SchemaFromFieldsOptions = {}
): JsonSchema {
	const properties: Record<string, JsonSchema> = {};
	const autoRequired: string[] = [];

	for (const [key, control] of Object.entries(fields)) {
		if (!control) {
			continue;
		}
		properties[key] = schemaForControl(control);
		if (isRequiredControl(control)) {
			autoRequired.push(key);
		}
	}

	const required =
		options.required !== undefined ? [...options.required] : autoRequired;

	const schema: JsonSchema = {
		type: "object",
		properties,
		additionalProperties: options.additionalProperties ?? false,
	};
	if (required.length) {
		schema.required = required;
	}
	return schema;
}

function readControlValue(control: Control): unknown {
	const name = controlName(control);
	switch (name) {
		case "sap.m.CheckBox":
			return callOptional<boolean>(control, "getSelected") ?? false;
		case "sap.m.Switch":
			return callOptional<boolean>(control, "getState") ?? false;
		case "sap.m.Select":
		case "sap.m.ComboBox":
			return callOptional<string>(control, "getSelectedKey") ?? "";
		case "sap.m.MultiComboBox":
			return callOptional<string[]>(control, "getSelectedKeys") ?? [];
		case "sap.m.RadioButtonGroup": {
			const index = callOptional<number>(control, "getSelectedIndex") ?? -1;
			const keys = radioGroupKeys(control);
			return index >= 0 && index < keys.length ? keys[index] : "";
		}
		case "sap.m.StepInput":
		case "sap.m.Slider":
			return callOptional<number>(control, "getValue") ?? 0;
		case "sap.m.Input": {
			const inputType = String(callOptional<string>(control, "getType") || "Text");
			const raw = callOptional<string>(control, "getValue") ?? "";
			if (inputType === "Number") {
				const n = Number(raw);
				return Number.isFinite(n) ? n : raw;
			}
			return raw;
		}
		default:
			return callOptional<string>(control, "getValue") ?? "";
	}
}

function writeControlValue(control: Control, value: unknown): void {
	const name = controlName(control);
	switch (name) {
		case "sap.m.CheckBox":
			callOptional(control, "setSelected", Boolean(value));
			return;
		case "sap.m.Switch":
			callOptional(control, "setState", Boolean(value));
			return;
		case "sap.m.Select":
		case "sap.m.ComboBox":
			callOptional(control, "setSelectedKey", toInputString(value));
			return;
		case "sap.m.MultiComboBox": {
			const keys = Array.isArray(value)
				? value.map((v) => toInputString(v))
				: value == null || value === ""
					? []
					: [toInputString(value)];
			callOptional(control, "setSelectedKeys", keys);
			return;
		}
		case "sap.m.RadioButtonGroup": {
			const keys = radioGroupKeys(control);
			const index = keys.indexOf(toInputString(value));
			if (index >= 0) {
				callOptional(control, "setSelectedIndex", index);
			}
			return;
		}
		case "sap.m.StepInput":
		case "sap.m.Slider": {
			const n = typeof value === "number" ? value : Number(value);
			if (Number.isFinite(n)) {
				callOptional(control, "setValue", n);
			}
			return;
		}
		case "sap.m.Input":
		case "sap.m.TextArea":
		case "sap.m.DatePicker":
		case "sap.m.DateTimePicker":
		case "sap.m.TimePicker":
			callOptional(control, "setValue", toInputString(value));
			return;
		default:
			if (typeof asAny(control).setValue === "function") {
				callOptional(control, "setValue", toInputString(value));
			}
	}
}

/** Read current control values into a plain object keyed like the field map. */
export function valuesFromFields(fields: WebMcpFieldMap): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [key, control] of Object.entries(fields)) {
		if (!control) {
			continue;
		}
		out[key] = readControlValue(control);
	}
	return out;
}

/** Apply an argument object (e.g. agent tool input) onto the mapped controls. */
export function applyValuesToFields(
	fields: WebMcpFieldMap,
	values: Record<string, unknown>
): void {
	for (const [key, control] of Object.entries(fields)) {
		if (!control || !(key in values)) {
			continue;
		}
		writeControlValue(control, values[key]);
	}
}
