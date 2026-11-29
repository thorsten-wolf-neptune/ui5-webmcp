import XMLView from "sap/ui/core/mvc/XMLView";

void XMLView.create({
	viewName: "ui5.webmcp.npm.consumer.view.App"
}).then((oView) => {
	oView.placeAt("content");
});
