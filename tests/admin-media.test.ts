import { describe, expect, it } from "vitest";

import { getPluginMediaUrl } from "../src/admin-media.js";

describe("password protected admin media helpers", () => {
	it("uses the media file route for local uploads", () => {
		expect(
			getPluginMediaUrl({
				id: "01MEDIA",
				filename: "logo.png",
				mimeType: "image/png",
				storageKey: "01MEDIA.png",
				size: 123,
				createdAt: "2026-04-24T00:00:00.000Z",
			}),
		).toBe("/_emdash/api/media/file/01MEDIA.png");
	});

	it("prefers explicit URLs for provider-backed media", () => {
		expect(
			getPluginMediaUrl({
				id: "provider-1",
				filename: "background.jpg",
				mimeType: "image/jpeg",
				url: "https://cdn.example.com/background.jpg",
				size: 456,
				createdAt: "2026-04-24T00:00:00.000Z",
				provider: "cloudflare-images",
			}),
		).toBe("https://cdn.example.com/background.jpg");
	});

	it("falls back to the media file route when only the id is available", () => {
		expect(
			getPluginMediaUrl({
				id: "plain-id",
				filename: "fallback.jpg",
				mimeType: "image/jpeg",
				size: 789,
				createdAt: "2026-04-24T00:00:00.000Z",
			}),
		).toBe("/_emdash/api/media/file/plain-id");
	});
});
