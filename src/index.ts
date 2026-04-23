/**
 * Password Protected EM — Plugin for EmDash CMS
 *
 * Full-featured password protection with global and per-content access control,
 * brute-force protection, CAPTCHA, IP rules, analytics, and a customisable lock screen.
 *
 * @example
 * ```typescript
 * // live.config.ts
 * import { passwordProtectedPlugin } from "@emdash-cms/plugin-password-protected-em";
 *
 * export default defineConfig({
 *   plugins: [passwordProtectedPlugin()],
 * });
 * ```
 */

import type { PluginDescriptor, ResolvedPlugin } from "emdash";
import { definePlugin } from "emdash";

import {
	analyticsSummaryHandler,
	analyticsRecentHandler,
	bruteForceStatusHandler,
	bruteForceUnlockIpHandler,
} from "./handlers/analytics.js";
import { logsListHandler, logsClearHandler, logsExportHandler } from "./handlers/logs.js";
import { lockScreenFragmentsHandler } from "./lock-screen.js";
import {
	passwordsListHandler,
	passwordCreateHandler,
	passwordUpdateHandler,
	passwordDeleteHandler,
	passwordResetCountHandler,
	passwordGenerateBypassHandler,
	passwordRevokeBypassHandler,
	contentConfigGetHandler,
	contentConfigSetHandler,
} from "./handlers/passwords.js";
import { settingsGetHandler, settingsSaveHandler } from "./handlers/settings.js";
import { unlockHandler, logoutHandler, statusHandler, bypassHandler } from "./handlers/unlock.js";
import {
	analyticsSummarySchema,
	analyticsRecentSchema,
	bruteForceStatusSchema,
	bruteForceUnlockIpSchema,
	bypassSchema,
	contentConfigGetSchema,
	contentConfigSetSchema,
	logsClearSchema,
	logsExportSchema,
	logsListSchema,
	logoutSchema,
	passwordCreateSchema,
	passwordDeleteSchema,
	passwordGenerateBypassSchema,
	passwordRevokeBypassSchema,
	passwordResetCountSchema,
	passwordsListSchema,
	passwordUpdateSchema,
	settingsGetSchema,
	settingsSaveSchema,
	statusSchema,
	unlockSchema,
} from "./schemas.js";
import { PASSWORD_PROTECTED_STORAGE_CONFIG } from "./storage.js";

// ─── Plugin Options ───────────────────────────────────────────────────────────

export interface PasswordProtectedPluginOptions {
	/** Allow the public unlock/status API endpoints */
	publicApi?: boolean;
}

// ─── Plugin Descriptor (for live.config.ts) ───────────────────────────────────

export function passwordProtectedPlugin(
	options: PasswordProtectedPluginOptions = {},
): PluginDescriptor<PasswordProtectedPluginOptions> {
	return {
		id: "password-protected-em",
		version: "0.1.0",
		entrypoint: "@emdash-cms/plugin-password-protected-em",
		adminEntry: "@emdash-cms/plugin-password-protected-em/admin",
		adminPages: [
			{ path: "/", label: "Password Protection", icon: "lock" },
			{ path: "/passwords", label: "Passwords", icon: "key" },
			{ path: "/settings", label: "Settings", icon: "gear" },
			{ path: "/logs", label: "Access Logs", icon: "list" },
		],
		adminWidgets: [
			{ id: "protection-summary", title: "Password Protection", size: "half" },
		],
		options,
		capabilities: ["email:send", "network:fetch", "page:inject"],
		allowedHosts: [
			"www.google.com",
			"hcaptcha.com",
		],
		storage: {
			passwords: {
				indexes: ["contentId", "contentType", "active", "createdAt"],
				uniqueIndexes: [],
			},
			accessLogs: {
				indexes: ["contentId", "status", "ipAddress", "createdAt"],
				uniqueIndexes: [],
			},
		},
	};
}

// ─── Plugin Implementation ────────────────────────────────────────────────────

export function createPlugin(options: PasswordProtectedPluginOptions = {}): ResolvedPlugin {
	return definePlugin({
		id: "password-protected-em",
		version: "0.1.0",
		capabilities: ["email:send", "network:fetch", "page:inject"],
		allowedHosts: ["www.google.com", "hcaptcha.com"],

		storage: PASSWORD_PROTECTED_STORAGE_CONFIG as never,

		hooks: {
			"plugin:install": {
				handler: async (_event, _ctx) => {
					// Initial setup — default settings are applied lazily on first read
				},
			},
			"page:fragments": {
				handler: lockScreenFragmentsHandler,
			},
		},

		routes: {
			// ── Public (visitor-facing) ────────────────────────────────────────
			...(options.publicApi !== false && {
				unlock: {
					public: true,
					input: unlockSchema,
					handler: unlockHandler as never,
				},
				logout: {
					public: true,
					input: logoutSchema,
					handler: logoutHandler as never,
				},
				status: {
					public: true,
					input: statusSchema,
					handler: statusHandler as never,
				},
				bypass: {
					public: true,
					input: bypassSchema,
					handler: bypassHandler as never,
				},
			}),

			// ── Password CRUD ──────────────────────────────────────────────────
			"passwords/list": {
				input: passwordsListSchema,
				handler: passwordsListHandler as never,
			},
			"passwords/create": {
				input: passwordCreateSchema,
				handler: passwordCreateHandler as never,
			},
			"passwords/update": {
				input: passwordUpdateSchema,
				handler: passwordUpdateHandler as never,
			},
			"passwords/delete": {
				input: passwordDeleteSchema,
				handler: passwordDeleteHandler as never,
			},
			"passwords/reset-count": {
				input: passwordResetCountSchema,
				handler: passwordResetCountHandler as never,
			},
			"passwords/generate-bypass": {
				input: passwordGenerateBypassSchema,
				handler: passwordGenerateBypassHandler as never,
			},
			"passwords/revoke-bypass": {
				input: passwordRevokeBypassSchema,
				handler: passwordRevokeBypassHandler as never,
			},

			// ── Per-content configuration ──────────────────────────────────────
			"content/config-get": {
				input: contentConfigGetSchema,
				handler: contentConfigGetHandler as never,
			},
			"content/config-set": {
				input: contentConfigSetSchema,
				handler: contentConfigSetHandler as never,
			},

			// ── Access logs ────────────────────────────────────────────────────
			"logs/list": {
				input: logsListSchema,
				handler: logsListHandler as never,
			},
			"logs/clear": {
				input: logsClearSchema,
				handler: logsClearHandler as never,
			},
			"logs/export": {
				input: logsExportSchema,
				handler: logsExportHandler as never,
			},

			// ── Settings ───────────────────────────────────────────────────────
			"settings/get": {
				input: settingsGetSchema,
				handler: settingsGetHandler as never,
			},
			"settings/save": {
				input: settingsSaveSchema,
				handler: settingsSaveHandler as never,
			},

			// ── Analytics ──────────────────────────────────────────────────────
			"analytics/summary": {
				input: analyticsSummarySchema,
				handler: analyticsSummaryHandler as never,
			},
			"analytics/recent": {
				input: analyticsRecentSchema,
				handler: analyticsRecentHandler as never,
			},

			// ── Brute-force management ─────────────────────────────────────────
			"brute-force/status": {
				input: bruteForceStatusSchema,
				handler: bruteForceStatusHandler as never,
			},
			"brute-force/unlock-ip": {
				input: bruteForceUnlockIpSchema,
				handler: bruteForceUnlockIpHandler as never,
			},
		},

		admin: {
			entry: "@emdash-cms/plugin-password-protected-em/admin",
			pages: [
				{ path: "/", label: "Password Protection", icon: "lock" },
				{ path: "/passwords", label: "Passwords", icon: "key" },
				{ path: "/settings", label: "Settings", icon: "gear" },
				{ path: "/logs", label: "Access Logs", icon: "list" },
			],
			widgets: [{ id: "protection-summary", title: "Password Protection", size: "half" }],
		},
	});
}

export default createPlugin;
export type * from "./types.js";
export type { PasswordProtectedStorage } from "./storage.js";
