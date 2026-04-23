import { describe, expect, it } from "vitest";

import { hashPassword } from "../src/crypto.js";
import { bypassHandler, statusHandler, unlockHandler } from "../src/handlers/unlock.js";
import { isContentProtected } from "../src/protection.js";
import type {
	PasswordRecord,
	PluginSettings,
	ContentProtectionConfig,
	UnlockSession,
} from "../src/types.js";

function createKv() {
	const records = new Map<string, unknown>();

	return {
		records,
		kv: {
			get: async <T>(key: string) => (records.get(key) as T | null | undefined) ?? null,
			set: async (key: string, value: unknown) => {
				records.set(key, value);
			},
			delete: async (key: string) => {
				records.delete(key);
			},
		},
	};
}

function createPasswordStorage(passwords: Array<{ id: string; data: PasswordRecord }>) {
	const records = new Map(passwords.map((entry) => [entry.id, entry.data]));

	return {
		records,
		passwords: {
			query: async ({ where }: { where?: Record<string, unknown> }) => ({
				items: [...records.entries()]
					.filter(([, data]) =>
						Object.entries(where ?? {}).every(
							([key, value]) => data[key as keyof PasswordRecord] === value,
						),
					)
					.map(([id, data]) => ({ id, data })),
				cursor: null,
			}),
			get: async (id: string) => records.get(id) ?? null,
			put: async (id: string, data: PasswordRecord) => {
				records.set(id, data);
			},
		},
		accessLogs: {
			put: async () => undefined,
		},
	};
}

function createSettings(overrides: Partial<PluginSettings> = {}): PluginSettings {
	return {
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
		...overrides,
	};
}

function createRouteContext(options: {
	storage: ReturnType<typeof createPasswordStorage>;
	kv: ReturnType<typeof createKv>["kv"];
	contentId: string;
	ip?: string;
}) {
	return {
		storage: options.storage,
		kv: options.kv,
		requestMeta: {
			ip: options.ip ?? "127.0.0.1",
			userAgent: "vitest",
			referer: null,
			geo: null,
		},
		request: new Request("https://example.com"),
		plugin: { id: "password-protected-em", version: "0.1.0" },
		log: {
			info: async () => undefined,
			warn: async () => undefined,
			error: async () => undefined,
			debug: async () => undefined,
		},
		site: { url: "https://example.com", name: "Example" },
		url: (path: string) => new URL(path, "https://example.com").toString(),
		input: {
			contentId: options.contentId,
		},
	} as const;
}

describe("password protected content", () => {
	it("treats content with active passwords as protected even without content config", async () => {
		const passwordHash = await hashPassword("secret");
		const now = new Date().toISOString();
		const storage = createPasswordStorage([
			{
				id: "pw-1",
				data: {
					contentId: "post-1",
					contentType: "post",
					passwordHash,
					label: "Post password",
					expiresAt: null,
					usageLimit: 0,
					usageCount: 0,
					oneTime: false,
					active: true,
					bypassToken: null,
					createdAt: now,
					updatedAt: now,
				},
			},
		]);
		const { kv, records } = createKv();
		records.set("settings", createSettings());

		await expect(
			isContentProtected(
				{
					storage,
					kv,
					plugin: { id: "password-protected-em", version: "0.1.0" },
					log: {
						info: async () => undefined,
						warn: async () => undefined,
						error: async () => undefined,
						debug: async () => undefined,
					},
					site: { url: "https://example.com", name: "Example" },
					url: (path: string) => new URL(path, "https://example.com").toString(),
				} as unknown as Parameters<typeof isContentProtected>[0],
				"post-1",
			),
		).resolves.toBe(true);
	});

	it("unlocks content passwords without requiring content config to be enabled", async () => {
		const passwordHash = await hashPassword("secret");
		const now = new Date().toISOString();
		const storage = createPasswordStorage([
			{
				id: "pw-1",
				data: {
					contentId: "post-1",
					contentType: "post",
					passwordHash,
					label: "Post password",
					expiresAt: null,
					usageLimit: 0,
					usageCount: 0,
					oneTime: false,
					active: true,
					bypassToken: null,
					createdAt: now,
					updatedAt: now,
				},
			},
		]);
		const { kv, records } = createKv();
		records.set("settings", createSettings());
		records.set("content:post-1", {
			enabled: false,
			passwordIds: [],
			requireAll: false,
		} satisfies ContentProtectionConfig);

		const result = await unlockHandler({
			...createRouteContext({ storage, kv, contentId: "post-1" }),
			input: {
				contentId: "post-1",
				password: "secret",
				rememberMe: false,
			},
		} as unknown as Parameters<typeof unlockHandler>[0]);

		expect(result).toMatchObject({
			success: true,
			protected: true,
		});

		const sessions = [...records.entries()].filter(([key]) => key.startsWith("session:"));
		expect(sessions).toHaveLength(1);
		const session = sessions[0]?.[1] as UnlockSession | undefined;
		const updatedPassword = storage.records.get("pw-1");
		expect(session?.contentId).toBe("post-1");
		expect(updatedPassword?.usageCount).toBe(1);
	});

	it("rejects passwords that are not assigned in the content config", async () => {
		const assignedHash = await hashPassword("assigned-secret");
		const extraHash = await hashPassword("extra-secret");
		const now = new Date().toISOString();
		const storage = createPasswordStorage([
			{
				id: "pw-assigned",
				data: {
					contentId: "post-1",
					contentType: "post",
					passwordHash: assignedHash,
					label: "Assigned password",
					expiresAt: null,
					usageLimit: 0,
					usageCount: 0,
					oneTime: false,
					active: true,
					bypassToken: null,
					createdAt: now,
					updatedAt: now,
				},
			},
			{
				id: "pw-extra",
				data: {
					contentId: "post-1",
					contentType: "post",
					passwordHash: extraHash,
					label: "Extra password",
					expiresAt: null,
					usageLimit: 0,
					usageCount: 0,
					oneTime: false,
					active: true,
					bypassToken: null,
					createdAt: now,
					updatedAt: now,
				},
			},
		]);
		const { kv, records } = createKv();
		records.set("settings", createSettings());
		records.set("content:post-1", {
			enabled: true,
			passwordIds: ["pw-assigned"],
			requireAll: false,
		} satisfies ContentProtectionConfig);

		await expect(
			unlockHandler({
				...createRouteContext({ storage, kv, contentId: "post-1" }),
				input: {
					contentId: "post-1",
					password: "extra-secret",
					rememberMe: false,
				},
			} as unknown as Parameters<typeof unlockHandler>[0]),
		).rejects.toMatchObject({
			code: "UNAUTHORIZED",
		});

		await expect(
			unlockHandler({
				...createRouteContext({ storage, kv, contentId: "post-1" }),
				input: {
					contentId: "post-1",
					password: "assigned-secret",
					rememberMe: false,
				},
			} as unknown as Parameters<typeof unlockHandler>[0]),
		).resolves.toMatchObject({
			success: true,
			protected: true,
		});
	});

	it("keeps require-all content locked until every required password is satisfied", async () => {
		const firstHash = await hashPassword("first-secret");
		const secondHash = await hashPassword("second-secret");
		const now = new Date().toISOString();
		const storage = createPasswordStorage([
			{
				id: "pw-first",
				data: {
					contentId: "post-1",
					contentType: "post",
					passwordHash: firstHash,
					label: "First password",
					expiresAt: null,
					usageLimit: 0,
					usageCount: 0,
					oneTime: false,
					active: true,
					bypassToken: null,
					createdAt: now,
					updatedAt: now,
				},
			},
			{
				id: "pw-second",
				data: {
					contentId: "post-1",
					contentType: "post",
					passwordHash: secondHash,
					label: "Second password",
					expiresAt: null,
					usageLimit: 0,
					usageCount: 0,
					oneTime: false,
					active: true,
					bypassToken: null,
					createdAt: now,
					updatedAt: now,
				},
			},
		]);
		const { kv, records } = createKv();
		records.set("settings", createSettings());
		records.set("content:post-1", {
			enabled: true,
			passwordIds: ["pw-first", "pw-second"],
			requireAll: true,
		} satisfies ContentProtectionConfig);

		const firstUnlock = await unlockHandler({
			...createRouteContext({ storage, kv, contentId: "post-1" }),
			input: {
				contentId: "post-1",
				password: "first-secret",
				rememberMe: false,
			},
		} as unknown as Parameters<typeof unlockHandler>[0]);

		expect(firstUnlock).toMatchObject({
			success: true,
			protected: true,
			partial: true,
			remainingPasswords: 1,
		});

		const partialStatus = await statusHandler({
			...createRouteContext({ storage, kv, contentId: "post-1" }),
			input: {
				contentId: "post-1",
				sessionToken: firstUnlock.token ?? undefined,
			},
		} as unknown as Parameters<typeof statusHandler>[0]);
		expect(partialStatus).toEqual({
			protected: true,
			unlocked: false,
			reason: "additional_password_required",
		});

		const secondUnlock = await unlockHandler({
			...createRouteContext({ storage, kv, contentId: "post-1" }),
			input: {
				contentId: "post-1",
				password: "second-secret",
				rememberMe: false,
				sessionToken: firstUnlock.token ?? undefined,
			},
		} as unknown as Parameters<typeof unlockHandler>[0]);

		expect(secondUnlock).toMatchObject({
			success: true,
			protected: true,
			partial: false,
		});

		const unlockedStatus = await statusHandler({
			...createRouteContext({ storage, kv, contentId: "post-1" }),
			input: {
				contentId: "post-1",
				sessionToken: secondUnlock.token ?? undefined,
			},
		} as unknown as Parameters<typeof statusHandler>[0]);
		expect(unlockedStatus).toMatchObject({
			protected: true,
			unlocked: true,
		});
	});

	it("consumes one-time bypass tokens after the first successful use", async () => {
		const passwordHash = await hashPassword("secret");
		const now = new Date().toISOString();
		const storage = createPasswordStorage([
			{
				id: "pw-1",
				data: {
					contentId: "post-1",
					contentType: "post",
					passwordHash,
					label: "Bypass password",
					expiresAt: null,
					usageLimit: 1,
					usageCount: 0,
					oneTime: true,
					active: true,
					bypassToken: "bypass-token",
					createdAt: now,
					updatedAt: now,
				},
			},
		]);
		const { kv, records } = createKv();
		records.set("settings", createSettings());

		await expect(
			bypassHandler({
				...createRouteContext({ storage, kv, contentId: "post-1" }),
				input: {
					bypassToken: "bypass-token",
				},
			} as unknown as Parameters<typeof bypassHandler>[0]),
		).resolves.toMatchObject({
			success: true,
			contentId: "post-1",
		});

		expect(storage.records.get("pw-1")).toMatchObject({
			usageCount: 1,
		});

		await expect(
			bypassHandler({
				...createRouteContext({ storage, kv, contentId: "post-1" }),
				input: {
					bypassToken: "bypass-token",
				},
			} as unknown as Parameters<typeof bypassHandler>[0]),
		).rejects.toMatchObject({
			code: "NOT_FOUND",
		});
	});

	it("does not return unsafe external redirect URLs after unlock", async () => {
		const passwordHash = await hashPassword("secret");
		const now = new Date().toISOString();
		const storage = createPasswordStorage([
			{
				id: "pw-1",
				data: {
					contentId: "post-1",
					contentType: "post",
					passwordHash,
					label: "Post password",
					expiresAt: null,
					usageLimit: 0,
					usageCount: 0,
					oneTime: false,
					active: true,
					bypassToken: null,
					createdAt: now,
					updatedAt: now,
				},
			},
		]);
		const { kv, records } = createKv();
		records.set(
			"settings",
			createSettings({
				redirectAfterUnlock: "https://evil.example/phish",
			}),
		);

		const result = await unlockHandler({
			...createRouteContext({ storage, kv, contentId: "post-1" }),
			input: {
				contentId: "post-1",
				password: "secret",
				rememberMe: false,
			},
		} as unknown as Parameters<typeof unlockHandler>[0]);

		expect(result.redirectUrl).toBeNull();
	});
});
