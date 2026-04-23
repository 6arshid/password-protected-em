/**
 * Admin routes for viewing and managing access logs.
 */

import type { PluginContext } from "emdash";
import type { z } from "zod";

import type { logsClearSchema, logsExportSchema, logsListSchema } from "../schemas.js";
import type { PasswordProtectedStorage } from "../storage.js";
import type { AccessLogRecord } from "../types.js";

type Ctx = PluginContext<PasswordProtectedStorage>;
type StorageWhere = Record<string, string | number | boolean | null>;

// ─── List ─────────────────────────────────────────────────────────────────────

export async function logsListHandler(
	ctx: Ctx & { input: z.infer<typeof logsListSchema> },
) {
	const { contentId, status, ipAddress, from, to, cursor, limit } = ctx.input;

	const where: StorageWhere = {};
	if (contentId) where.contentId = contentId;
	if (status !== "all") where.status = status;
	if (ipAddress) where.ipAddress = ipAddress;

	const result = await ctx.storage.accessLogs.query({
		where: Object.keys(where).length ? where : undefined,
		orderBy: { createdAt: "desc" },
		limit,
		cursor,
	});

	let items = result.items.map((r) => ({ id: r.id, ...(r.data as AccessLogRecord) }));

	// Post-filter by date range (storage query doesn't support range on non-composite)
	if (from) items = items.filter((r) => r.createdAt >= from);
	if (to) items = items.filter((r) => r.createdAt <= to);

	return { items, nextCursor: result.cursor ?? null, total: items.length };
}

// ─── Clear ────────────────────────────────────────────────────────────────────

export async function logsClearHandler(
	ctx: Ctx & { input: z.infer<typeof logsClearSchema> },
) {
	const { before, contentId } = ctx.input;

	// Fetch all matching logs
	const where: StorageWhere = {};
	if (contentId) where.contentId = contentId;

	let deleted = 0;
	let cursor: string | undefined;

	do {
		const result = await ctx.storage.accessLogs.query({
			where: Object.keys(where).length ? where : undefined,
			orderBy: { createdAt: "asc" },
			limit: 500,
			cursor,
		});

		const toDelete = result.items
			.filter((r) => !before || (r.data as AccessLogRecord).createdAt <= before)
			.map((r) => r.id);

		if (toDelete.length) {
			await ctx.storage.accessLogs.deleteMany(toDelete);
			deleted += toDelete.length;
		}

		cursor = result.cursor;
	} while (cursor);

	return { deleted };
}

// ─── Export (CSV) ─────────────────────────────────────────────────────────────

export async function logsExportHandler(
	ctx: Ctx & { input: z.infer<typeof logsExportSchema> },
) {
	const { contentId, status, from, to } = ctx.input;

	const where: StorageWhere = {};
	if (contentId) where.contentId = contentId;
	if (status !== "all") where.status = status;

	const rows: AccessLogRecord[] = [];
	let cursor: string | undefined;

	do {
		const result = await ctx.storage.accessLogs.query({
			where: Object.keys(where).length ? where : undefined,
			orderBy: { createdAt: "desc" },
			limit: 1000,
			cursor,
		});

		for (const r of result.items) {
			const rec = r.data as AccessLogRecord;
			if (from && rec.createdAt < from) continue;
			if (to && rec.createdAt > to) continue;
			rows.push(rec);
		}

		cursor = result.cursor;
	} while (cursor);

	const headers = ["ipAddress", "contentId", "status", "userAgent", "passwordId", "createdAt"];
	const escape = (v: string | null) =>
		v == null ? "" : `"${String(v).replace(/"/g, '""')}"`;

	const csv =
		headers.join(",") +
		"\n" +
		rows
			.map((r) =>
				[
					escape(r.ipAddress),
					escape(r.contentId),
					escape(r.status),
					escape(r.userAgent),
					escape(r.passwordId),
					escape(r.createdAt),
				].join(","),
			)
			.join("\n");

	return { csv, rows: rows.length };
}
