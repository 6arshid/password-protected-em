import { describe, expect, it } from "vitest";

import { buildMarkup } from "../src/lock-screen.js";
import type { PluginSettings } from "../src/types.js";

const settings: PluginSettings = {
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

describe("lock screen markup", () => {
	it("includes mobile-friendly layout rules so the unlock form fits narrow screens", () => {
		const markup = buildMarkup(settings);

		expect(markup).toContain("@media (max-width: 640px)");
		expect(markup).toContain("width: min(100%, 420px);");
		expect(markup).toContain("overflow: auto;");
	});
});
