/**
 * Zod schemas for route input validation.
 */

import { z } from "astro/zod";

// ─── Shared primitives ───────────────────────────────────────────────────────

const contentId = z.string().min(1).max(255);
const passwordId = z.string().min(1).max(255);

// ─── Public routes ───────────────────────────────────────────────────────────

export const unlockSchema = z.object({
	contentId,
	password: z.string().min(1).max(1024),
	rememberMe: z.boolean().optional().default(false),
	sessionToken: z.string().min(1).optional(),
	/** reCAPTCHA / hCaptcha response token */
	captchaToken: z.string().optional(),
});

export const logoutSchema = z.object({
	contentId,
	sessionToken: z.string().min(1),
});

export const statusSchema = z.object({
	contentId,
	sessionToken: z.string().optional(),
});

export const bypassSchema = z.object({
	bypassToken: z.string().min(1),
});

// ─── Password management ─────────────────────────────────────────────────────

export const passwordsListSchema = z.object({
	contentId: z.string().optional(),
	contentType: z
		.enum(["site", "page", "post", "category", "homepage"])
		.optional(),
	active: z.boolean().optional(),
	cursor: z.string().optional(),
	limit: z.number().int().min(1).max(200).optional().default(50),
});

export const passwordCreateSchema = z.object({
	contentId,
	contentType: z.enum(["site", "page", "post", "category", "homepage"]),
	password: z.string().min(1).max(1024),
	label: z.string().min(1).max(255),
	expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
	usageLimit: z.number().int().min(0).optional().default(0),
	oneTime: z.boolean().optional().default(false),
	active: z.boolean().optional().default(true),
});

export const passwordUpdateSchema = z.object({
	id: passwordId,
	label: z.string().min(1).max(255).optional(),
	password: z.string().min(1).max(1024).optional(),
	expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
	usageLimit: z.number().int().min(0).optional(),
	oneTime: z.boolean().optional(),
	active: z.boolean().optional(),
});

export const passwordDeleteSchema = z.object({ id: passwordId });

export const passwordResetCountSchema = z.object({ id: passwordId });

export const passwordGenerateBypassSchema = z.object({ id: passwordId });

export const passwordRevokeBypassSchema = z.object({ id: passwordId });

// ─── Content protection config ────────────────────────────────────────────────

export const contentConfigGetSchema = z.object({ contentId });

export const contentConfigSetSchema = z.object({
	contentId,
	enabled: z.boolean(),
	passwordIds: z.array(z.string()),
	requireAll: z.boolean().optional().default(false),
});

// ─── Access logs ─────────────────────────────────────────────────────────────

export const logsListSchema = z.object({
	contentId: z.string().optional(),
	status: z.enum(["success", "fail", "all"]).optional().default("all"),
	ipAddress: z.string().optional(),
	from: z.string().datetime({ offset: true }).optional(),
	to: z.string().datetime({ offset: true }).optional(),
	cursor: z.string().optional(),
	limit: z.number().int().min(1).max(500).optional().default(100),
});

export const logsClearSchema = z.object({
	before: z.string().datetime({ offset: true }).optional(),
	contentId: z.string().optional(),
});

export const logsExportSchema = z.object({
	contentId: z.string().optional(),
	status: z.enum(["success", "fail", "all"]).optional().default("all"),
	from: z.string().datetime({ offset: true }).optional(),
	to: z.string().datetime({ offset: true }).optional(),
});

// ─── Settings ────────────────────────────────────────────────────────────────

export const settingsGetSchema = z.object({});

export const settingsSaveSchema = z.object({
	globalProtectionEnabled: z.boolean().optional(),
	maintenanceMode: z.boolean().optional(),
	maxAttempts: z.number().int().min(1).max(100).optional(),
	lockoutMinutes: z.number().int().min(1).max(10080).optional(),
	rememberDays: z.number().int().min(0).max(365).optional(),
	recaptchaEnabled: z.boolean().optional(),
	recaptchaSiteKey: z.string().optional(),
	recaptchaSecretKey: z.string().optional(),
	hcaptchaEnabled: z.boolean().optional(),
	hcaptchaSiteKey: z.string().optional(),
	hcaptchaSecretKey: z.string().optional(),
	ipWhitelist: z.array(z.string()).optional(),
	ipBlacklist: z.array(z.string()).optional(),
	lockScreenTitle: z.string().max(255).optional(),
	lockScreenLogo: z.string().max(2048).optional(),
	lockScreenBgColor: z.string().max(50).optional(),
	lockScreenBtnColor: z.string().max(50).optional(),
	lockScreenFontColor: z.string().max(50).optional(),
	lockScreenBgImage: z.string().max(2048).optional(),
	darkMode: z.boolean().optional(),
	redirectAfterUnlock: z.string().max(2048).optional(),
	customCss: z.string().max(10000).optional(),
	emailAlerts: z.boolean().optional(),
	alertEmail: z.string().email().or(z.literal("")).optional(),
});

// ─── Analytics ───────────────────────────────────────────────────────────────

export const analyticsSummarySchema = z.object({
	days: z.number().int().min(1).max(365).optional().default(7),
});

export const analyticsRecentSchema = z.object({
	limit: z.number().int().min(1).max(100).optional().default(20),
});

// ─── Brute-force management ───────────────────────────────────────────────────

export const bruteForceStatusSchema = z.object({});

export const bruteForceUnlockIpSchema = z.object({
	ipAddress: z.string().min(1),
});
