import { apiFetch, parseApiResponse } from "emdash/plugin-utils";

const MEDIA_API = "/_emdash/api/media";

export interface PluginAdminMediaItem {
	id: string;
	filename: string;
	mimeType: string;
	size: number | null;
	createdAt: string;
	url?: string;
	storageKey?: string;
	provider?: string;
	width?: number;
	height?: number;
	alt?: string;
	caption?: string;
}

interface PluginAdminMediaListResponse {
	items: PluginAdminMediaItem[];
	nextCursor?: string;
}

export function getPluginMediaUrl(item: PluginAdminMediaItem): string {
	if (item.provider && item.provider !== "local" && item.url) return item.url;
	if (item.storageKey) return `${MEDIA_API}/file/${item.storageKey}`;
	return item.url || `${MEDIA_API}/file/${item.id}`;
}

export async function fetchPluginImageMediaList(): Promise<PluginAdminMediaListResponse> {
	const params = new URLSearchParams({ mimeType: "image/", limit: "60" });
	const response = await apiFetch(`${MEDIA_API}?${params}`);
	return parseApiResponse<PluginAdminMediaListResponse>(response, "Failed to load media library");
}

function getImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
	if (!file.type.startsWith("image/")) return Promise.resolve(null);

	return new Promise((resolve) => {
		const image = new window.Image();
		image.onload = () => {
			resolve({ width: image.naturalWidth, height: image.naturalHeight });
			URL.revokeObjectURL(image.src);
		};
		image.onerror = () => {
			resolve(null);
			URL.revokeObjectURL(image.src);
		};
		image.src = URL.createObjectURL(file);
	});
}

export async function uploadPluginImage(file: File): Promise<PluginAdminMediaItem> {
	const dimensions = await getImageDimensions(file);
	const formData = new FormData();
	formData.append("file", file);
	if (dimensions?.width) formData.append("width", String(dimensions.width));
	if (dimensions?.height) formData.append("height", String(dimensions.height));

	const response = await apiFetch(MEDIA_API, { method: "POST", body: formData });
	const data = await parseApiResponse<{ item: PluginAdminMediaItem }>(
		response,
		"Failed to upload image",
	);
	return data.item;
}
