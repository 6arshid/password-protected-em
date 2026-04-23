/**
 * Admin routes for plugin-wide settings.
 */

import type { PluginContext } from "emdash";
import type { z } from "zod";

import type { settingsGetSchema, settingsSaveSchema } from "../schemas.js";
import type { PasswordProtectedStorage } from "../storage.js";
import type { PluginSettings } from "../types.js";
import { DEFAULT_SETTINGS } from "../types.js";

type Ctx = PluginContext<PasswordProtectedStorage>;

export async function settingsGetHandler(ctx: Ctx & { input: z.infer<typeof settingsGetSchema> }) {
	const stored = await ctx.kv.get<PluginSettings>("settings");
	const settings: PluginSettings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };

	// Redact secret keys in the response
	return {
		...settings,
		recaptchaSecretKey: settings.recaptchaSecretKey ? "••••••••" : "",
		hcaptchaSecretKey: settings.hcaptchaSecretKey ? "••••••••" : "",
	};
}

export async function settingsSaveHandler(
	ctx: Ctx & { input: z.infer<typeof settingsSaveSchema> },
) {
	const stored = await ctx.kv.get<PluginSettings>("settings");
	const current: PluginSettings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };

	const patch = ctx.input;

	// Don't overwrite secrets when the client sends the redacted placeholder
	const recaptchaSecretKey =
		patch.recaptchaSecretKey !== undefined && patch.recaptchaSecretKey !== "••••••••"
			? patch.recaptchaSecretKey
			: current.recaptchaSecretKey;

	const hcaptchaSecretKey =
		patch.hcaptchaSecretKey !== undefined && patch.hcaptchaSecretKey !== "••••••••"
			? patch.hcaptchaSecretKey
			: current.hcaptchaSecretKey;

	const updated: PluginSettings = {
		...current,
		...patch,
		recaptchaSecretKey,
		hcaptchaSecretKey,
	};

	await ctx.kv.set("settings", updated);

	return {
		...updated,
		recaptchaSecretKey: updated.recaptchaSecretKey ? "••••••••" : "",
		hcaptchaSecretKey: updated.hcaptchaSecretKey ? "••••••••" : "",
	};
}
