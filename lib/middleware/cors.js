/**
 * Custom CORS middleware for UI5 local serve (cross-origin playground hosts).
 */
const cors = require("cors");

/**
 * @param {object} parameters Parameters
 * @param {@ui5/logger/Logger} parameters.log Logger instance
 * @param {object} parameters.options Options
 * @param {object} [parameters.options.configuration] Custom server middleware configuration from ui5.yaml
 * @returns {Function} Middleware function
 */
module.exports = function ({ log, options }) {
	const config = options.configuration || {};

	let corsOrigin = process.env.CORS_ORIGIN || config.origin || "*";
	if (corsOrigin !== "*" && corsOrigin.includes(",")) {
		corsOrigin = corsOrigin.split(",").map((origin) => origin.trim());
	}

	const corsMethods =
		process.env.CORS_METHODS ||
		config.methods ||
		"GET,HEAD,PUT,PATCH,POST,DELETE";

	const corsCredentials =
		process.env.CORS_CREDENTIALS === "true" || config.credentials || false;

	const corsMaxAge = parseInt(process.env.CORS_MAX_AGE || "86400", 10);

	const corsOptions = {
		origin: corsOrigin,
		methods: corsMethods,
		preflightContinue: config.preflightContinue || false,
		optionsSuccessStatus: config.optionsSuccessStatus || 204,
		credentials: corsCredentials,
		maxAge: corsMaxAge,
	};

	log.info(`CORS middleware initialized with options: ${JSON.stringify(corsOptions)}`);
	return cors(corsOptions);
};
