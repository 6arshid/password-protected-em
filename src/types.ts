/**
 * TypeScript interfaces for the Password Protected EM plugin.
 */

export type ContentType = "site" | "page" | "post" | "category" | "homepage";

export interface PasswordRecord {
	/** "global" for site-wide protection, otherwise the content ID */
	contentId: string;
	contentType: ContentType;
	/** PBKDF2-hashed password */
	passwordHash: string;
	/** Human-readable label, e.g. "Client Access" */
	label: string;
	/** ISO datetime after which the password is invalid; null = never expires */
	expiresAt: string | null;
	/** 0 = unlimited; positive = max unlock uses */
	usageLimit: number;
	usageCount: number;
	/** true = invalidated after first successful use */
	oneTime: boolean;
	active: boolean;
	/** Opaque token used for secret access links and QR codes; null = disabled */
	bypassToken: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface AccessLogRecord {
	ipAddress: string;
	contentId: string;
	status: "success" | "fail";
	userAgent: string;
	/** null on failed attempts where password could not be matched */
	passwordId: string | null;
	createdAt: string;
}

export interface BruteForceEntry {
	attempts: number;
	/** ISO datetime; null = not currently locked */
	lockedUntil: string | null;
	lastAttempt: string;
}

export interface UnlockSession {
	contentId: string;
	passwordId: string;
	passwordIds?: string[];
	ipAddress: string;
	expiresAt: string;
	createdAt: string;
}

export interface ContentProtectionConfig {
	enabled: boolean;
	/** IDs of passwords from the `passwords` storage collection */
	passwordIds: string[];
	/** true = visitor must satisfy ALL passwords; false = any one password suffices */
	requireAll: boolean;
}

export interface PluginSettings {
	globalProtectionEnabled: boolean;
	maintenanceMode: boolean;
	/** Failed attempts before lockout; default 5 */
	maxAttempts: number;
	/** Minutes an IP stays locked after exceeding maxAttempts; default 30 */
	lockoutMinutes: number;
	/** Days the "remember me" session cookie lives; default 7 */
	rememberDays: number;
	/** reCAPTCHA v2/v3 */
	recaptchaEnabled: boolean;
	recaptchaSiteKey: string;
	recaptchaSecretKey: string;
	/** hCaptcha */
	hcaptchaEnabled: boolean;
	hcaptchaSiteKey: string;
	hcaptchaSecretKey: string;
	/** Comma-separated CIDRs or IPs that bypass all protection */
	ipWhitelist: string[];
	/** Comma-separated CIDRs or IPs that are permanently blocked */
	ipBlacklist: string[];
	/** Lock screen customisation */
	lockScreenTitle: string;
	lockScreenLogo: string;
	lockScreenBgColor: string;
	lockScreenBtnColor: string;
	lockScreenFontColor: string;
	lockScreenBgImage: string;
	darkMode: boolean;
	/** URL to redirect to after a successful unlock; empty = stay on page */
	redirectAfterUnlock: string;
	customCss: string;
	/** Send an email when suspicious activity is detected */
	emailAlerts: boolean;
	alertEmail: string;
}

export const DEFAULT_SETTINGS: PluginSettings = {
	globalProtectionEnabled: false,
	maintenanceMode: false,
	maxAttempts: 5,
	lockoutMinutes: 30,
	rememberDays: 7,
	recaptchaEnabled: false,
	recaptchaSiteKey: "",
	recaptchaSecretKey: "",
	hcaptchaEnabled: false,
	hcaptchaSiteKey: "",
	hcaptchaSecretKey: "",
	ipWhitelist: [],
	ipBlacklist: [],
	lockScreenTitle: "Protected Content",
	lockScreenLogo: "",
	lockScreenBgColor: "#ffffff",
	lockScreenBtnColor: "#1a56db",
	lockScreenFontColor: "#111827",
	lockScreenBgImage: "",
	darkMode: false,
	redirectAfterUnlock: "",
	customCss: "",
	emailAlerts: false,
	alertEmail: "",
};
