/**
 * Public-facing routes: unlock, logout, status, bypass.
 */

import type { PluginContext, RouteContext } from "emdash";
import { PluginRouteError } from "emdash";
import type { z } from "zod";

import { generateToken, verifyPassword } from "../crypto.js";
import {
	getProtectionState,
	getSatisfiedPasswordIds,
	getSettings,
	getValidSession,
	isContentProtected,
	isPasswordUsable,
	isSessionUnlockedForContent,
} from "../protection.js";
import type { bypassSchema, logoutSchema, statusSchema, unlockSchema } from "../schemas.js";
import type { PasswordProtectedStorage } from "../storage.js";
import type {
	AccessLogRecord,
	BruteForceEntry,
	PasswordRecord,
	PluginSettings,
	UnlockSession,
} from "../types.js";

type Ctx = PluginContext<PasswordProtectedStorage>;
type RouteCtx<T> = RouteContext<T> & Ctx;

function sanitizeRedirectUrl(raw: string): string | null {
	if (!raw) return null;
	if (raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) {
		return raw;
	}
	return null;
}

async function getBruteForce(ctx: Ctx, ip: string): Promise<BruteForceEntry> {
	return (
		(await ctx.kv.get<BruteForceEntry>(`brute:${ip}`)) ?? {
			attempts: 0,
			lockedUntil: null,
			lastAttempt: new Date(0).toISOString(),
		}
	);
}

async function setBruteForce(ctx: Ctx, ip: string, entry: BruteForceEntry): Promise<void> {
	await ctx.kv.set(`brute:${ip}`, entry);
}

async function writeLog(ctx: Ctx, record: AccessLogRecord): Promise<void> {
	const { ulid } = await import("ulidx");
	await ctx.storage.accessLogs.put(ulid(), record);
}

export async function unlockHandler(ctx: RouteCtx<z.infer<typeof unlockSchema>>) {
	const { contentId, password, rememberMe, sessionToken, captchaToken } = ctx.input;
	const ip = ctx.requestMeta.ip ?? "unknown";
	const ua = ctx.request.headers.get("user-agent") ?? "";
	const settings = await getSettings(ctx);

	if (settings.ipBlacklist.includes(ip)) {
		throw PluginRouteError.forbidden("Access denied from this IP address.");
	}

	const whitelisted = settings.ipWhitelist.includes(ip);

	if (!whitelisted) {
		const bruteForceState = await getBruteForce(ctx, ip);
		if (bruteForceState.lockedUntil && new Date(bruteForceState.lockedUntil) > new Date()) {
			await writeLog(ctx, {
				ipAddress: ip,
				contentId,
				status: "fail",
				userAgent: ua,
				passwordId: null,
				createdAt: new Date().toISOString(),
			});
			throw PluginRouteError.forbidden(
				`Too many failed attempts. Try again after ${bruteForceState.lockedUntil}.`,
			);
		}

		if (settings.recaptchaEnabled || settings.hcaptchaEnabled) {
			if (!captchaToken) {
				throw PluginRouteError.badRequest("CAPTCHA token required.");
			}
			const verified = await verifyCaptcha(settings, captchaToken, ip, ctx);
			if (!verified) {
				throw PluginRouteError.badRequest("CAPTCHA verification failed.");
			}
		}
	}

	const { allPasswords, requireAll } = await getProtectionState(ctx, contentId);
	if (allPasswords.length === 0) {
		return { success: true, protected: false, token: null };
	}

	const existingSession = sessionToken ? await getValidSession(ctx, sessionToken) : null;
	const satisfiedIds =
		existingSession && (existingSession.contentId === contentId || existingSession.contentId === "global")
			? getSatisfiedPasswordIds(existingSession)
			: new Set<string>();

	let matchedPassword: (typeof allPasswords)[0] | null = null;
	for (const entry of allPasswords) {
		if (await verifyPassword(password, entry.data.passwordHash)) {
			matchedPassword = entry;
			break;
		}
	}

	if (!matchedPassword) {
		if (!whitelisted) {
			const bruteForceState = await getBruteForce(ctx, ip);
			const attempts = bruteForceState.attempts + 1;
			const lockedUntil =
				attempts >= settings.maxAttempts
					? new Date(Date.now() + settings.lockoutMinutes * 60_000).toISOString()
					: null;
			await setBruteForce(ctx, ip, {
				attempts,
				lockedUntil,
				lastAttempt: new Date().toISOString(),
			});

			if (lockedUntil && settings.emailAlerts && settings.alertEmail && ctx.email) {
				await ctx.email
					.send({
						to: settings.alertEmail,
						subject: "Password Protected EM â€” brute-force alert",
						text: `IP ${ip} has been locked out after ${attempts} failed attempts on content "${contentId}".`,
					})
					.catch(() => {
						/* non-critical */
					});
			}
		}

		await writeLog(ctx, {
			ipAddress: ip,
			contentId,
			status: "fail",
			userAgent: ua,
			passwordId: null,
			createdAt: new Date().toISOString(),
		});
		throw PluginRouteError.unauthorized("Incorrect password.");
	}

	const token = existingSession ? sessionToken! : generateToken();
	const expiresAt =
		existingSession?.expiresAt ??
		new Date(Date.now() + (rememberMe ? settings.rememberDays : 1) * 86_400_000).toISOString();
	const createdAt = existingSession?.createdAt ?? new Date().toISOString();
	const alreadySatisfied = satisfiedIds.has(matchedPassword.id);
	satisfiedIds.add(matchedPassword.id);

	await ctx.kv.set(`session:${token}`, {
		contentId,
		passwordId: matchedPassword.id,
		passwordIds: [...satisfiedIds],
		ipAddress: ip,
		expiresAt,
		createdAt,
	} satisfies UnlockSession);

	if (!alreadySatisfied) {
		await ctx.storage.passwords.put(matchedPassword.id, {
			...matchedPassword.data,
			usageCount: matchedPassword.data.usageCount + 1,
			updatedAt: new Date().toISOString(),
		} satisfies PasswordRecord);
	}

	if (!whitelisted) {
		await setBruteForce(ctx, ip, {
			attempts: 0,
			lockedUntil: null,
			lastAttempt: new Date().toISOString(),
		});
	}

	await writeLog(ctx, {
		ipAddress: ip,
		contentId,
		status: "success",
		userAgent: ua,
		passwordId: matchedPassword.id,
		createdAt: new Date().toISOString(),
	});

	const partial = requireAll && allPasswords.some((entry) => !satisfiedIds.has(entry.id));

	return {
		success: true,
		protected: true,
		token,
		expiresAt,
		partial,
		remainingPasswords: partial
			? allPasswords.filter((entry) => !satisfiedIds.has(entry.id)).length
			: 0,
		redirectUrl: partial ? null : sanitizeRedirectUrl(settings.redirectAfterUnlock),
	};
}

export async function logoutHandler(ctx: RouteCtx<z.infer<typeof logoutSchema>>) {
	const { sessionToken } = ctx.input;
	await ctx.kv.delete(`session:${sessionToken}`);
	return { success: true };
}

export async function statusHandler(ctx: RouteCtx<z.infer<typeof statusSchema>>) {
	const { contentId, sessionToken } = ctx.input;
	const settings = await getSettings(ctx);
	const ip = ctx.requestMeta.ip ?? "unknown";

	if (settings.ipWhitelist.includes(ip)) {
		return { protected: false, unlocked: true };
	}

	if (settings.ipBlacklist.includes(ip)) {
		return { protected: true, unlocked: false, reason: "blocked" };
	}

	if (!(await isContentProtected(ctx, contentId))) {
		return { protected: false, unlocked: true };
	}

	if (!sessionToken) {
		return { protected: true, unlocked: false };
	}

	const session = await getValidSession(ctx, sessionToken);
	if (!session) {
		return { protected: true, unlocked: false };
	}

	if (session.contentId !== contentId && session.contentId !== "global") {
		return { protected: true, unlocked: false, reason: "wrong_content" };
	}

	const unlocked = await isSessionUnlockedForContent(ctx, contentId, session);
	if (!unlocked) {
		return { protected: true, unlocked: false, reason: "additional_password_required" };
	}

	return {
		protected: true,
		unlocked: true,
		expiresAt: session.expiresAt,
	};
}

export async function bypassHandler(ctx: RouteCtx<z.infer<typeof bypassSchema>>) {
	const { bypassToken } = ctx.input;
	const ip = ctx.requestMeta.ip ?? "unknown";
	const settings = await getSettings(ctx);

	if (settings.ipBlacklist.includes(ip)) {
		throw PluginRouteError.forbidden("Access denied from this IP address.");
	}

	const allPasswords = await ctx.storage.passwords.query({
		where: { active: true },
		limit: 1000,
	});

	const match = allPasswords.items.find(
		(record) => (record.data as PasswordRecord).bypassToken === bypassToken,
	);
	if (!match) {
		throw PluginRouteError.notFound("Invalid or expired bypass token.");
	}

	const password = match.data as PasswordRecord;
	const now = new Date().toISOString();
	if (!isPasswordUsable(password, now)) {
		throw PluginRouteError.notFound("Invalid or expired bypass token.");
	}

	const protection = await getProtectionState(ctx, password.contentId);
	const allowedByContentConfig = protection.allPasswords.some((entry) => entry.id === match.id);
	if (!allowedByContentConfig) {
		throw PluginRouteError.notFound("Invalid or expired bypass token.");
	}

	const token = generateToken();
	const expiresAt = new Date(Date.now() + settings.rememberDays * 86_400_000).toISOString();
	const partial =
		protection.requireAll && protection.allPasswords.some((entry) => entry.id !== match.id);

	await ctx.kv.set(`session:${token}`, {
		contentId: password.contentId,
		passwordId: match.id,
		passwordIds: [match.id],
		ipAddress: ip,
		expiresAt,
		createdAt: now,
	} satisfies UnlockSession);

	await ctx.storage.passwords.put(match.id, {
		...password,
		usageCount: password.usageCount + 1,
		updatedAt: now,
	} satisfies PasswordRecord);

	const ua = ctx.request.headers.get("user-agent") ?? "";
	await writeLog(ctx, {
		ipAddress: ip,
		contentId: password.contentId,
		status: "success",
		userAgent: ua,
		passwordId: match.id,
		createdAt: now,
	});

	return {
		success: true,
		token,
		expiresAt,
		contentId: password.contentId,
		partial,
		remainingPasswords: partial ? protection.allPasswords.length - 1 : 0,
	};
}

async function verifyCaptcha(
	settings: PluginSettings,
	token: string,
	remoteIp: string,
	ctx: Ctx,
): Promise<boolean> {
	if (!ctx.http) return true;

	try {
		if (settings.recaptchaEnabled && settings.recaptchaSecretKey) {
			const res = await ctx.http.fetch("https://www.google.com/recaptcha/api/siteverify", {
				method: "POST",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body: `secret=${encodeURIComponent(settings.recaptchaSecretKey)}&response=${encodeURIComponent(token)}&remoteip=${encodeURIComponent(remoteIp)}`,
			});
			const json = (await res.json()) as { success: boolean };
			return json.success;
		}

		if (settings.hcaptchaEnabled && settings.hcaptchaSecretKey) {
			const res = await ctx.http.fetch("https://hcaptcha.com/siteverify", {
				method: "POST",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body: `secret=${encodeURIComponent(settings.hcaptchaSecretKey)}&response=${encodeURIComponent(token)}&remoteip=${encodeURIComponent(remoteIp)}`,
			});
			const json = (await res.json()) as { success: boolean };
			return json.success;
		}
	} catch {
		return true;
	}

	return true;
}
