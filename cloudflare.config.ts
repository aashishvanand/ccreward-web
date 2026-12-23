import { bindings, defineConfig } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .env.local, dist/server/.dev.vars. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

/**
 * Wrangler environments are selected through ctx.mode and the cf --mode flag.
 * @see https://developers.cloudflare.com/workers/wrangler/environments/
 */

export default defineConfig((ctx) => {
	switch (ctx.mode) {
		case "dev": {
			return {
				worker: {
					name: "ccreward-web-dev",
					compatibilityDate: "2026-12-15",
					compatibilityFlags: [
						"nodejs_compat",
					],
					entrypoint: "./worker/index.ts",
					observability: {
						logs: {
							enabled: true,
							headSamplingRate: 1,
							invocationLogs: false,
							persist: true,
						},
					},
					assets: {
						notFoundHandling: "none",
						runWorkerFirst: [
							"/robots.txt",
							"/_vinext/static-cache/*",
						],
					},
					domains: [
						"dev.ccreward.app",
					],
					env: {
						IMAGES: bindings.images({}),
						ASSETS: bindings.assets(),
					},
				},
			};
		}
		case "prod": {
			return {
				worker: {
					name: "ccreward-web-prod",
					compatibilityDate: "2026-12-15",
					compatibilityFlags: [
						"nodejs_compat",
					],
					entrypoint: "./worker/index.ts",
					observability: {
						logs: {
							enabled: true,
							headSamplingRate: 1,
							invocationLogs: false,
							persist: true,
						},
					},
					assets: {
						notFoundHandling: "none",
						runWorkerFirst: [
							"/robots.txt",
							"/_vinext/static-cache/*",
						],
					},
					domains: [
						"ccreward.app",
					],
					env: {
						IMAGES: bindings.images({}),
						ASSETS: bindings.assets(),
					},
				},
			};
		}
		default: {
			return {
				worker: {
					name: "ccreward-web",
					compatibilityDate: "2026-12-15",
					compatibilityFlags: [
						"nodejs_compat",
					],
					entrypoint: "./worker/index.ts",
					observability: {
						logs: {
							enabled: true,
							headSamplingRate: 1,
							invocationLogs: false,
							persist: true,
						},
					},
					assets: {
						notFoundHandling: "none",
						runWorkerFirst: [
							"/robots.txt",
							"/_vinext/static-cache/*",
						],
					},
					env: {
						IMAGES: bindings.images({}),
						ASSETS: bindings.assets(),
					},
				},
			};
		}
	}
});
