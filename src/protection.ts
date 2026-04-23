import type { PluginContext, PublicPageContext } from "emdash";

import type { PasswordProtectedStorage } from "./storage.js";
import type {
	ContentProtectionConfig,
	PasswordRecord,
	PluginSettings,
	UnlockSession,
} from "./types.js";
import { DEFAULT_SETTINGS } from "./types.js";

type Ctx = PluginContext<PasswordProtectedStorage>;

export interface ProtectionState {
	config: ContentProtectionConfig | null;
	globalPasswords: Array<{ id: string; data: PasswordRecord }>;
	contentPasswords: Array<{ id: string; data: PasswordRecord }>;
	allPasswords: Array<{ id: string; data: PasswordRecord }>;
	requireAll: boolean;
}

export async function getSettings(ctx: Ctx): Promise<PluginSettings> {
	const stored = await ctx.kv.get<PluginSettings>("settings");
	return { ...DEFAULT_SETTINGS, ...stored };
}

export async function getContentConfig(
	ctx: Ctx,
	contentId: string,
): Promise<ContentProtectionConfig | null> {
	return ctx.kv.get<ContentProtectionConfig>(`content:${contentId}`);
}

export async function getActivePasswords(
	ctx: Ctx,
	contentId: string,
): Promise<Array<{ id: string; data: PasswordRecord }>> {
	const now = new Date().toISOString();

	const result = await ctx.storage.passwords.query({
		where: { contentId, active: true },
		orderBy: { createdAt: "asc" },
		limit: 50,
	});

	return result.items
		.map((record) => ({ id: record.id, data: record.data as PasswordRecord }))
		.filter((record) => isPasswordUsable(record.data, now));
}

export function isPasswordUsable(record: PasswordRecord, now: string = new Date().toISOString()): boolean {
	if (record.expiresAt && record.expiresAt < now) return false;
	if (record.oneTime && record.usageCount > 0) return false;
	if (record.usageLimit > 0 && record.usageCount >= record.usageLimit) {
		return false;
	}
	return true;
}

export async function getProtectionState(ctx: Ctx, contentId: string): Promise<ProtectionState> {
	const [config, globalPasswords, rawContentPasswords] = await Promise.all([
		getContentConfig(ctx, contentId),
		getActivePasswords(ctx, "global"),
		contentId === "global" ? Promise.resolve([]) : getActivePasswords(ctx, contentId),
	]);

	let contentPasswords = rawContentPasswords;
	if (config?.enabled && config.passwordIds.length > 0) {
		const allowedIds = new Set(config.passwordIds);
		contentPasswords = rawContentPasswords.filter((record) => allowedIds.has(record.id));
	}

	const allPasswords = [...globalPasswords, ...contentPasswords];

	return {
		config,
		globalPasswords,
		contentPasswords,
		allPasswords,
		requireAll: (config?.enabled ?? false) && (config?.requireAll ?? false) && allPasswords.length > 0,
	};
}

export function getSatisfiedPasswordIds(session: UnlockSession): Set<string> {
	if (session.passwordIds && session.passwordIds.length > 0) {
		return new Set(session.passwordIds);
	}
	return new Set([session.passwordId]);
}

export async function isSessionUnlockedForContent(
	ctx: Ctx,
	contentId: string,
	session: UnlockSession,
): Promise<boolean> {
	const { allPasswords, requireAll } = await getProtectionState(ctx, contentId);
	if (allPasswords.length === 0) return false;

	const satisfied = getSatisfiedPasswordIds(session);
	if (requireAll) {
		return allPasswords.every((record) => satisfied.has(record.id));
	}

	return allPasswords.some((record) => satisfied.has(record.id));
}

export async function isContentProtected(ctx: Ctx, contentId: string): Promise<boolean> {
	const [settings, config, globalPasswords, contentPasswords] = await Promise.all([
		getSettings(ctx),
		getContentConfig(ctx, contentId),
		getActivePasswords(ctx, "global"),
		getActivePasswords(ctx, contentId),
	]);

	return (
		settings.globalProtectionEnabled ||
		settings.maintenanceMode ||
		globalPasswords.length > 0 ||
		contentPasswords.length > 0 ||
		(config?.enabled ?? false)
	);
}

export async function getValidSession(
	ctx: Ctx,
	sessionToken: string,
): Promise<UnlockSession | null> {
	const session = await ctx.kv.get<UnlockSession>(`session:${sessionToken}`);
	if (!session) return null;

	if (new Date(session.expiresAt) < new Date()) {
		await ctx.kv.delete(`session:${sessionToken}`);
		return null;
	}

	return session;
}

export function getPageContentId(page: PublicPageContext): string {
	return page.content?.id ?? "global";
}
