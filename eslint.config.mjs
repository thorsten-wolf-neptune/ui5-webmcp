import eslint from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
	{
		ignores: [
			"eslint.config.mjs",
			"ui5lint.config.mjs",
			"scripts/**",
			"**/*.gen.d.ts",
		],
	},
	eslint.configs.recommended,
	...tseslint.configs.recommended,
	...tseslint.configs.recommendedTypeChecked,
	{
		languageOptions: {
			globals: {
				...globals.browser,
				sap: "readonly",
			},
			ecmaVersion: 2023,
			parserOptions: {
				projectService: true,
				tsconfigRootDir: import.meta.dirname,
			},
		},
		rules: {
			"@typescript-eslint/no-unsafe-function-type": "off",
			"@typescript-eslint/no-redundant-type-constituents": "warn",
		},
	},
	{
		files: ["test/**/qunit/**/*.{ts,js}", "test/**/*.qunit.ts"],
		languageOptions: {
			globals: {
				...globals.qunit,
			},
		},
		rules: {
			"@typescript-eslint/no-misused-promises": "off",
			"@typescript-eslint/require-await": "off",
		},
	}
);
