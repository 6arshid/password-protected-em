/**
 * Admin routes for CRUD management of passwords.
 */

import type { PluginContext } from "emdash";
import { PluginRouteError } from "emdash";
import { ulid } from "ulidx";
import type { z } from "zod";

import { hashPassword, generateToken } from "../crypto.js";
import type {
	passwordCreateSchema,
	passwordDeleteSchema,
	passwordGenerateBypassSchema,
	passwordRevokeBypassSchema,
	passwordResetCountSchema,
	passwordsListSchema,
	passwordUpdateSchema,
	contentConfigGetSchema,
	contentConfigSetSchema,
} from "../schemas.js";
import type { PasswordProtectedStorage } from "../storage.js";
import type { ContentProtectionConfig, PasswordRecord } from "../types.js";

type Ctx = PluginContext<PasswordProtectedStorage>;
type StorageWhere = Record<string, string | number | boolean | null>;

// ─── List ─────────────────────────────────────────────────────────────────────

export async function passwordsListHandler(
	ctx: Ctx & { input: z.infer<typeof passwordsListSchema> },
) {
	const { contentId, contentType, active, cursor, limit } = ctx.input;

	const where: StorageWhere = {};
	if (contentId !== undefined) where.contentId = contentId;
	if (contentType !== undefined) where.contentType = contentType;
	if (active !== undefined) where.active = active;

	const result = await ctx.storage.passwords.query({
		where: Object.keys(where).length ? where : undefined,
		orderBy: { createdAt: "desc" },
		limit,
		cursor,
	});

	return {
		items: result.items.map((r) => {
			const pw = r.data as PasswordRecord;
			return {
				id: r.id,
				contentId: pw.contentId,
				contentType: pw.contentType,
				label: pw.label,
				expiresAt: pw.expiresAt,
				usageLimit: pw.usageLimit,
				usageCount: pw.usageCount,
				oneTime: pw.oneTime,
				active: pw.active,
				hasBypassToken: !!pw.bypassToken,
				createdAt: pw.createdAt,
				updatedAt: pw.updatedAt,
				// never expose the hash or raw bypassToken via list
			};
		}),
		nextCursor: result.cursor ?? null,
	};
}

// ─── Create ───────────────────────────────────────────────────────────────────

export async function passwordCreateHandler(
	ctx: Ctx & { input: z.infer<typeof passwordCreateSchema> },
) {
	const { password, label, contentId, contentType, expiresAt, usageLimit, oneTime, active } =
		ctx.input;

	const now = new Date().toISOString();
	const id = ulid();
	const record: PasswordRecord = {
		contentId,
		contentType,
		passwordHash: await hashPassword(password),
		label,
		expiresAt: expiresAt ?? null,
		usageLimit: usageLimit ?? 0,
		usageCount: 0,
		oneTime: oneTime ?? false,
		active: active ?? true,
		bypassToken: null,
		createdAt: now,
		updatedAt: now,
	};

	await ctx.storage.passwords.put(id, record);
	return { id, ...record, passwordHash: undefined };
}

// ─── Update ───────────────────────────────────────────────────────────────────

export async function passwordUpdateHandler(
	ctx: Ctx & { input: z.infer<typeof passwordUpdateSchema> },
) {
	const { id, password, label, expiresAt, usageLimit, oneTime, active } = ctx.input;

	const existing = await ctx.storage.passwords.get(id);
	if (!existing) throw PluginRouteError.notFound("Password not found.");

	const current = existing as PasswordRecord;
	const updated: PasswordRecord = {
		...current,
		label: label ?? current.label,
		passwordHash: password ? await hashPassword(password) : current.passwordHash,
		expiresAt: expiresAt !== undefined ? (expiresAt ?? null) : current.expiresAt,
		usageLimit: usageLimit ?? current.usageLimit,
		oneTime: oneTime ?? current.oneTime,
		active: active ?? current.active,
		updatedAt: new Date().toISOString(),
	};

	await ctx.storage.passwords.put(id, updated);
	return { id, ...updated, passwordHash: undefined };
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function passwordDeleteHandler(
	ctx: Ctx & { input: z.infer<typeof passwordDeleteSchema> },
) {
	const { id } = ctx.input;
	const deleted = await ctx.storage.passwords.delete(id);
	if (!deleted) throw PluginRouteError.notFound("Password not found.");
	return { success: true };
}

// ─── Reset usage count ────────────────────────────────────────────────────────

export async function passwordResetCountHandler(
	ctx: Ctx & { input: z.infer<typeof passwordResetCountSchema> },
) {
	const { id } = ctx.input;
	const existing = await ctx.storage.passwords.get(id);
	if (!existing) throw PluginRouteError.notFound("Password not found.");

	const updated: PasswordRecord = {
		...(existing as PasswordRecord),
		usageCount: 0,
		updatedAt: new Date().toISOString(),
	};
	await ctx.storage.passwords.put(id, updated);
	return { id, usageCount: 0 };
}

// ─── Bypass token management ─────────────────────────────────────────────────

export async function passwordGenerateBypassHandler(
	ctx: Ctx & { input: z.infer<typeof passwordGenerateBypassSchema> },
) {
	const { id } = ctx.input;
	const existing = await ctx.storage.passwords.get(id);
	if (!existing) throw PluginRouteError.notFound("Password not found.");

	const bypassToken = generateToken();
	const updated: PasswordRecord = {
		...(existing as PasswordRecord),
		bypassToken,
		updatedAt: new Date().toISOString(),
	};
	await ctx.storage.passwords.put(id, updated);
	return { id, bypassToken };
}

export async function passwordRevokeBypassHandler(
	ctx: Ctx & { input: z.infer<typeof passwordRevokeBypassSchema> },
) {
	const { id } = ctx.input;
	const existing = await ctx.storage.passwords.get(id);
	if (!existing) throw PluginRouteError.notFound("Password not found.");

	const updated: PasswordRecord = {
		...(existing as PasswordRecord),
		bypassToken: null,
		updatedAt: new Date().toISOString(),
	};
	await ctx.storage.passwords.put(id, updated);
	return { success: true };
}

// ─── Per-content config ──────────────────────────────────────────────────────

export async function contentConfigGetHandler(
	ctx: Ctx & { input: z.infer<typeof contentConfigGetSchema> },
) {
	const { contentId } = ctx.input;
	const config =
		(await ctx.kv.get<ContentProtectionConfig>(`content:${contentId}`)) ?? {
			enabled: false,
			passwordIds: [],
			requireAll: false,
		};
	return config;
}

export async function contentConfigSetHandler(
	ctx: Ctx & { input: z.infer<typeof contentConfigSetSchema> },
) {
	const { contentId, enabled, passwordIds, requireAll } = ctx.input;
	const config: ContentProtectionConfig = { enabled, passwordIds, requireAll: requireAll ?? false };
	await ctx.kv.set(`content:${contentId}`, config);
	return { contentId, ...config };
}
