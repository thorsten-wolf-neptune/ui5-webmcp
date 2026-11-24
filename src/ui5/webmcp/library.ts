/*!
 * ${copyright}
 */

// Keep sap.ui.core as the only hard library dependency. sap.m is optional
// (demos / schemaFromFields duck-typing); apps that need it declare it themselves.
import "sap/ui/core/library";

import { initLibrary } from "./compat/bootstrap";

/**
 * @namespace ui5.webmcp
 */
const thisLib = initLibrary({
	name: "ui5.webmcp",
	version: "${version}",
	dependencies: [
		// keep in sync with the ui5.yaml and .library files
		"sap.ui.core",
	],
	types: [],
	interfaces: [],
	controls: [],
	elements: ["ui5.webmcp.WebMcpTool"],
	noLibraryCSS: true,
});

export default thisLib;
