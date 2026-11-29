/**
 * Minimal CORS headers for local UI5 serve (playground / inspector on another origin).
 * No `cors` package — Allow-Origin * and simple preflight only.
 */
/**
 * @param {object} parameters Parameters
 * @param {@ui5/logger/Logger} parameters.log Logger instance
 * @param {object} parameters.options Options
 * @param {object} [parameters.options.configuration] From ui5.yaml
 * @returns {Function} Middleware function
 */
module.exports = function ({ log, options }) {
	const config = options.configuration || {};
	const origin = process.env.CORS_ORIGIN || config.origin || "*";
	const methods =
		process.env.CORS_METHODS ||
		config.methods ||
		"GET,HEAD,PUT,PATCH,POST,DELETE";
	const maxAge = process.env.CORS_MAX_AGE || "86400";

	log.info(`CORS middleware: origin=${origin} methods=${methods}`);

	return function corsMiddleware(req, res, next) {
		res.setHeader("Access-Control-Allow-Origin", origin);
		res.setHeader("Access-Control-Allow-Methods", methods);
		res.setHeader(
			"Access-Control-Allow-Headers",
			req.headers["access-control-request-headers"] ||
				"Content-Type, Authorization"
		);
		res.setHeader("Access-Control-Max-Age", maxAge);

		if (req.method === "OPTIONS") {
			res.statusCode = 204;
			res.end();
			return;
		}
		next();
	};
};
