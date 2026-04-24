export type SearchableContentType = "page" | "post" | "category" | "homepage";

export function getContentSearchPath(contentType: SearchableContentType): string | null {
	if (contentType === "category") {
		return "/_emdash/api/taxonomies/category/terms";
	}

	if (contentType === "post") {
		return "/_emdash/api/content/posts?limit=100";
	}

	if (contentType === "page" || contentType === "homepage") {
		return "/_emdash/api/content/pages?limit=100";
	}

	return null;
}
