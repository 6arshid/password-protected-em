import { describe, expect, it } from "vitest";

import { getContentSearchPath } from "../src/admin-search.js";

describe("getContentSearchPath", () => {
	it("uses the singular category taxonomy slug for category lookups", () => {
		expect(getContentSearchPath("category")).toBe("/_emdash/api/taxonomies/category/terms");
	});

	it("uses the posts collection endpoint for post lookups", () => {
		expect(getContentSearchPath("post")).toBe("/_emdash/api/content/posts?limit=100");
	});

	it("uses the pages collection endpoint for page-like lookups", () => {
		expect(getContentSearchPath("page")).toBe("/_emdash/api/content/pages?limit=100");
		expect(getContentSearchPath("homepage")).toBe("/_emdash/api/content/pages?limit=100");
	});
});
