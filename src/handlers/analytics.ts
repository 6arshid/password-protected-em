/**
 * Admin routes for analytics and brute-force management.
 */

import type { PluginContext } from "emdash";
import type { z } from "zod";

import type {
	analyticsSummarySchema,
	analyticsRecentSchema,
	bruteForceStatusSchema,
	bruteForceUnlockIpSchema,
} from "../schemas.js";
import type { PasswordProtectedStorage } from "../storage.js";
import type { AccessLogRecord, BruteForceEntry } from "../types.js";

type Ctx = PluginContext<PasswordProtectedStorage>;

// ─── Summary ──────────────────────────────────────────────────────────────────

export async function analyticsSummaryHandler(
	ctx: Ctx & { input: z.infer<typeof analyticsSummarySchema> },
) {
	const { days } = ctx.input;
	const since = new Date(Date.now() - days * 86_400_000).toISOString();

	const [successResult, failResult, totalPasswords, totalPasswordsActive] = await Promise.all([
		ctx.storage.accessLogs.query({
			where: { status: "success" },
			orderBy: { createdAt: "desc" },
			limit: 10_000,
		}).catch((e: unknown) => { console.error("[pp-em] accessLogs.query(success) failed:", e); throw e; }),
		ctx.storage.accessLogs.query({
			where: { status: "fail" },
			orderBy: { createdAt: "desc" },
			limit: 10_000,
		}).catch((e: unknown) => { console.error("[pp-em] accessLogs.query(fail) failed:", e); throw e; }),
		ctx.storage.passwords.count()
			.catch((e: unknown) => { console.error("[pp-em] passwords.count() failed:", e); throw e; }),
		ctx.storage.passwords.count({ active: true })
			.catch((e: unknown) => { console.error("[pp-em] passwords.count(active) failed:", e); throw e; }),
	]);

	const successInWindow = successResult.items.filter(
		(r) => (r.data as AccessLogRecord).createdAt >= since,
	).length;
	const failInWindow = failResult.items.filter(
		(r) => (r.data as AccessLogRecord).createdAt >= since,
	).length;

	// Daily breakdown for the sparkline
	const dailyMap = new Map<string, { success: number; fail: number }>();
	for (let i = 0; i < days; i++) {
		const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
		dailyMap.set(d, { success: 0, fail: 0 });
	}

	for (const r of successResult.items) {
		const day = (r.data as AccessLogRecord).createdAt.slice(0, 10);
		const entry = dailyMap.get(day);
		if (entry) entry.success++;
	}
	for (const r of failResult.items) {
		const day = (r.data as AccessLogRecord).createdAt.slice(0, 10);
		const entry = dailyMap.get(day);
		if (entry) entry.fail++;
	}

	// Unique IPs that failed
	const uniqueFailIps = new Set(
		failResult.items
			.filter((r) => (r.data as AccessLogRecord).createdAt >= since)
			.map((r) => (r.data as AccessLogRecord).ipAddress),
	).size;

	// Top targeted content
	const contentCounts = new Map<string, number>();
	for (const r of [...successResult.items, ...failResult.items]) {
		const cid = (r.data as AccessLogRecord).contentId;
		contentCounts.set(cid, (contentCounts.get(cid) ?? 0) + 1);
	}
	const topContent = [...contentCounts.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 5)
		.map(([contentId, count]) => ({ contentId, count }));

	return {
		window: { days, since },
		totals: {
			successfulUnlocks: successInWindow,
			failedAttempts: failInWindow,
			uniqueAttackerIps: uniqueFailIps,
		},
		passwords: {
			total: totalPasswords,
			active: totalPasswordsActive,
		},
		daily: [...dailyMap.entries()]
			.sort((a, b) => a[0].localeCompare(b[0]))
			.map(([date, counts]) => ({ date, ...counts })),
		topContent,
	};
}

// ─── Recent activity ─────────────────────────────────────────────────────────

export async function analyticsRecentHandler(
	ctx: Ctx & { input: z.infer<typeof analyticsRecentSchema> },
) {
	const { limit } = ctx.input;

	const result = await ctx.storage.accessLogs.query({
		orderBy: { createdAt: "desc" },
		limit,
	});

	return {
		items: result.items.map((r) => ({
			id: r.id,
			...(r.data as AccessLogRecord),
		})),
	};
}

// ─── Brute-force: list locked IPs ─────────────────────────────────────────────

export async function bruteForceStatusHandler(
	ctx: Ctx & { input: z.infer<typeof bruteForceStatusSchema> },
) {
	// KV doesn't support list-by-prefix in all runtimes, so we track locked IPs
	// in a dedicated "brute:index" key that the unlock handler also maintains.
	const index = (await ctx.kv.get<string[]>("brute:index")) ?? [];
	const now = new Date().toISOString();

	const results: Array<{
		ipAddress: string;
		attempts: number;
		lockedUntil: string | null;
		locked: boolean;
	}> = [];

	for (const ip of index) {
		const entry = await ctx.kv.get<BruteForceEntry>(`brute:${ip}`);
		if (!entry) continue;
		results.push({
			ipAddress: ip,
			attempts: entry.attempts,
			lockedUntil: entry.lockedUntil,
			locked: !!entry.lockedUntil && entry.lockedUntil > now,
		});
	}

	return { items: results.filter((r) => r.attempts > 0) };
}

// ─── Brute-force: manually unlock an IP ──────────────────────────────────────

export async function bruteForceUnlockIpHandler(
	ctx: Ctx & { input: z.infer<typeof bruteForceUnlockIpSchema> },
) {
	const { ipAddress } = ctx.input;
	await ctx.kv.delete(`brute:${ipAddress}`);

	// Remove from index
	const index = (await ctx.kv.get<string[]>("brute:index")) ?? [];
	await ctx.kv.set("brute:index", index.filter((ip) => ip !== ipAddress));

	return { success: true, ipAddress };
}
