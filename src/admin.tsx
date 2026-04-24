/**
 * Password Protected EM — Admin UI
 *
 * Four pages:
 *  /           Dashboard (stats + recent activity)
 *  /passwords  Password management (CRUD, bypass tokens)
 *  /settings   Global settings, lock screen, IP rules, CAPTCHA
 *  /logs       Filterable access log viewer with CSV export
 *
 * Plus one dashboard widget: protection-summary
 */

import { Button, Input, Badge, Loader } from "@cloudflare/kumo";
import {
	Lock,
	LockOpen,
	Key,
	ShieldCheck,
	ShieldWarning,
	Gear,
	List,
	Plus,
	Trash,
	PencilSimple,
	ArrowCounterClockwise,
	Link,
	QrCode,
	X,
	Check,
	Warning,
	CheckCircle,
	XCircle,
	Eye,
	EyeSlash,
	Download,
	Funnel,
	Globe,
	EnvelopeSimple,
	ChartBar,
	Clock,
	UserCircle,
} from "@phosphor-icons/react";
import type { PluginAdminExports } from "emdash";
import { apiFetch as baseFetch, parseApiResponse } from "emdash/plugin-utils";
import * as React from "react";

import {
	fetchPluginImageMediaList,
	getPluginMediaUrl,
	type PluginAdminMediaItem,
	uploadPluginImage,
} from "./admin-media.js";
import { getContentSearchPath, type SearchableContentType } from "./admin-search.js";

// ─── API helpers ──────────────────────────────────────────────────────────────

const API = "/_emdash/api/plugins/password-protected-em";

function errMsg(e: unknown): string {
	return e instanceof Error ? e.message : "Unknown error";
}

function api(route: string, body?: unknown) {
	return baseFetch(`${API}/${route}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body ?? {}),
	});
}

function apiGet<T>(path: string) {
	return baseFetch(path).then(parseApiResponse) as Promise<T>;
}

// ─── Shared UI primitives ─────────────────────────────────────────────────────

const card: React.CSSProperties = {
	background: "var(--color-surface, #fff)",
	border: "1px solid var(--color-border, #e5e7eb)",
	borderRadius: 10,
	padding: "20px 24px",
};

const sectionTitle: React.CSSProperties = {
	fontSize: 13,
	fontWeight: 600,
	textTransform: "uppercase",
	letterSpacing: "0.05em",
	color: "var(--color-text-muted, #6b7280)",
	marginBottom: 12,
};

const table: React.CSSProperties = {
	width: "100%",
	borderCollapse: "collapse",
	fontSize: 14,
};

const th: React.CSSProperties = {
	textAlign: "left",
	padding: "8px 12px",
	borderBottom: "1px solid var(--color-border, #e5e7eb)",
	color: "var(--color-text-muted, #6b7280)",
	fontWeight: 600,
	fontSize: 12,
	textTransform: "uppercase",
	letterSpacing: "0.04em",
};

const td: React.CSSProperties = {
	padding: "10px 12px",
	borderBottom: "1px solid var(--color-border-light, #f3f4f6)",
	verticalAlign: "middle",
};

const responsiveStyles = `
.pp-em-page {
	width: 100%;
	margin: 0 auto;
	padding: 24px 16px 32px;
	box-sizing: border-box;
}

.pp-em-toolbar {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 16px;
	flex-wrap: wrap;
}

.pp-em-toolbar-actions {
	display: flex;
	gap: 8px;
	flex-wrap: wrap;
}

.pp-em-form-row {
	display: grid;
	grid-template-columns: minmax(0, 200px) minmax(0, 1fr);
	gap: 12px;
	align-items: start;
	margin-bottom: 18px;
}

.pp-em-form-field {
	min-width: 0;
}

.pp-em-inline-controls {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.pp-em-table-wrap {
	width: 100%;
	overflow-x: auto;
	-webkit-overflow-scrolling: touch;
}

.pp-em-table-wrap table {
	min-width: 640px;
}

.pp-em-tabs {
	display: flex;
	gap: 4px;
	margin-bottom: 24px;
	background: var(--color-surface-alt, #f3f4f6);
	border-radius: 8px;
	padding: 4px;
	width: 100%;
	flex-wrap: wrap;
	box-sizing: border-box;
}

.pp-em-tab {
	flex: 1 1 120px;
	text-align: center;
}

.pp-em-actions {
	display: flex;
	gap: 6px;
	flex-wrap: wrap;
}

.pp-em-modal-overlay {
	position: fixed;
	inset: 0;
	background: rgba(0, 0, 0, 0.5);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 16px;
	overflow: auto;
	z-index: 1000;
	box-sizing: border-box;
}

.pp-em-modal-card {
	width: min(100%, 480px);
	position: relative;
}

.pp-em-filter-bar {
	display: flex;
	gap: 12px;
	margin-bottom: 20px;
	align-items: center;
	flex-wrap: wrap;
}

.pp-em-filter-input {
	flex: 1 1 220px;
	min-width: 180px;
}

.pp-em-save-bar {
	display: flex;
	align-items: center;
	gap: 12px;
	margin-top: 20px;
	flex-wrap: wrap;
}

.pp-em-preview-shell {
	padding: clamp(16px, 4vw, 40px);
}

.pp-em-preview-card {
	width: min(100%, 320px);
}

.pp-em-media-field {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.pp-em-media-preview {
	display: flex;
	align-items: center;
	gap: 12px;
	flex-wrap: wrap;
}

.pp-em-media-thumb {
	width: 88px;
	height: 88px;
	border-radius: 10px;
	object-fit: cover;
	background: var(--color-surface-alt, #f3f4f6);
	border: 1px solid var(--color-border, #e5e7eb);
	flex-shrink: 0;
}

.pp-em-media-meta {
	flex: 1 1 220px;
	min-width: 0;
}

.pp-em-media-url {
	font-size: 12px;
	line-height: 1.5;
	color: var(--color-text-muted, #6b7280);
	word-break: break-all;
}

.pp-em-media-actions {
	display: flex;
	gap: 8px;
	flex-wrap: wrap;
}

.pp-em-media-picker-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
	gap: 12px;
	max-height: min(50vh, 420px);
	overflow: auto;
	padding-inline-end: 4px;
}

.pp-em-media-picker-item {
	display: flex;
	flex-direction: column;
	gap: 8px;
	width: 100%;
	padding: 8px;
	border-radius: 10px;
	border: 1px solid var(--color-border, #e5e7eb);
	background: var(--color-surface, #fff);
	cursor: pointer;
	text-align: start;
}

.pp-em-media-picker-item-active {
	border-color: #1a56db;
	box-shadow: 0 0 0 2px rgba(26, 86, 219, 0.16);
}

.pp-em-media-picker-item img {
	width: 100%;
	aspect-ratio: 1;
	border-radius: 8px;
	object-fit: cover;
	background: var(--color-surface-alt, #f3f4f6);
}

@media (max-width: 720px) {
	.pp-em-page {
		padding: 20px 12px 28px;
	}

	.pp-em-form-row {
		grid-template-columns: 1fr;
		gap: 8px;
	}

	.pp-em-toolbar-actions {
		width: 100%;
	}

	.pp-em-toolbar-actions > * {
		flex: 1 1 100%;
	}

	.pp-em-inline-controls {
		align-items: stretch;
	}

	.pp-em-media-actions > * {
		flex: 1 1 100%;
	}

	.pp-em-table-wrap table {
		min-width: 560px;
	}
}
`;

function PageShell({ maxWidth, children }: { maxWidth: number; children: React.ReactNode }) {
	return (
		<div className="pp-em-page" style={{ maxWidth }}>
			<style>{responsiveStyles}</style>
			{children}
		</div>
	);
}

function TableWrap({ children }: { children: React.ReactNode }) {
	return <div className="pp-em-table-wrap">{children}</div>;
}

function StatCard({
	label,
	value,
	icon,
	color = "#1a56db",
}: {
	label: string;
	value: string | number;
	icon: React.ReactNode;
	color?: string;
}) {
	return (
		<div style={{ ...card, display: "flex", alignItems: "center", gap: 16 }}>
			<div
				style={{
					width: 44,
					height: 44,
					borderRadius: 10,
					background: `${color}18`,
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					color,
					flexShrink: 0,
				}}
			>
				{icon}
			</div>
			<div>
				<div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1 }}>{value}</div>
				<div style={{ fontSize: 13, color: "var(--color-text-muted, #6b7280)", marginTop: 3 }}>
					{label}
				</div>
			</div>
		</div>
	);
}

function StatusBadge({ status }: { status: "success" | "fail" }) {
	return status === "success" ? (
		<span
			style={{
				display: "inline-flex",
				alignItems: "center",
				gap: 4,
				color: "#059669",
				fontSize: 13,
				fontWeight: 500,
			}}
		>
			<CheckCircle size={14} weight="fill" /> Success
		</span>
	) : (
		<span
			style={{
				display: "inline-flex",
				alignItems: "center",
				gap: 4,
				color: "#dc2626",
				fontSize: 13,
				fontWeight: 500,
			}}
		>
			<XCircle size={14} weight="fill" /> Failed
		</span>
	);
}

function Toggle({
	checked,
	onChange,
	label,
}: {
	checked: boolean;
	onChange: (v: boolean) => void;
	label: string;
}) {
	return (
		<label
			style={{
				display: "flex",
				alignItems: "center",
				gap: 10,
				cursor: "pointer",
				userSelect: "none",
			}}
		>
			<div
				onClick={() => onChange(!checked)}
				style={{
					width: 40,
					height: 22,
					borderRadius: 11,
					background: checked ? "#1a56db" : "var(--color-border, #d1d5db)",
					position: "relative",
					transition: "background 0.2s",
					cursor: "pointer",
					flexShrink: 0,
				}}
			>
				<div
					style={{
						position: "absolute",
						top: 3,
						left: checked ? 21 : 3,
						width: 16,
						height: 16,
						borderRadius: "50%",
						background: "#fff",
						transition: "left 0.2s",
						boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
					}}
				/>
			</div>
			<span style={{ fontSize: 14 }}>{label}</span>
		</label>
	);
}

function FormRow({
	label,
	children,
	hint,
}: {
	label: string;
	children: React.ReactNode;
	hint?: string;
}) {
	return (
		<div className="pp-em-form-row">
			<div>
				<div style={{ fontSize: 14, fontWeight: 500 }}>{label}</div>
				{hint && (
					<div style={{ fontSize: 12, color: "var(--color-text-muted, #6b7280)", marginTop: 3 }}>
						{hint}
					</div>
				)}
			</div>
			<div className="pp-em-form-field">{children}</div>
		</div>
	);
}

function ImagePickerModal({
	open,
	title,
	selectedUrl,
	onClose,
	onSelect,
}: {
	open: boolean;
	title: string;
	selectedUrl: string;
	onClose: () => void;
	onSelect: (url: string) => void;
}) {
	const [items, setItems] = React.useState<PluginAdminMediaItem[]>([]);
	const [loading, setLoading] = React.useState(false);
	const [uploading, setUploading] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);
	const [selectedItem, setSelectedItem] = React.useState<PluginAdminMediaItem | null>(null);
	const fileInputRef = React.useRef<HTMLInputElement>(null);

	React.useEffect(() => {
		if (!open) {
			setItems([]);
			setSelectedItem(null);
			setError(null);
			return;
		}

		let cancelled = false;
		setLoading(true);
		setError(null);

		fetchPluginImageMediaList()
			.then((data) => {
				if (cancelled) return;
				setItems(data.items);
				setSelectedItem(data.items.find((item) => getPluginMediaUrl(item) === selectedUrl) ?? null);
			})
			.catch((e) => {
				if (!cancelled) setError(errMsg(e));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, [open, selectedUrl]);

	const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;

		setUploading(true);
		setError(null);
		try {
			const uploaded = await uploadPluginImage(file);
			const uploadedUrl = getPluginMediaUrl(uploaded);
			setItems((current) => [uploaded, ...current.filter((item) => item.id !== uploaded.id)]);
			setSelectedItem(uploaded);
			onSelect(uploadedUrl);
			onClose();
		} catch (e) {
			setError(errMsg(e));
		} finally {
			setUploading(false);
		}
	};

	if (!open) return null;

	return (
		<div className="pp-em-modal-overlay">
			<div className="pp-em-modal-card" style={{ ...card, width: "min(100%, 760px)" }}>
				<button
					onClick={onClose}
					style={{
						position: "absolute",
						top: 12,
						right: 12,
						background: "none",
						border: "none",
						cursor: "pointer",
						color: "var(--color-text-muted, #6b7280)",
					}}
				>
					<X size={18} />
				</button>
				<div style={{ marginBottom: 16 }}>
					<h2 style={{ fontSize: 18, fontWeight: 600, margin: "0 0 6px" }}>{title}</h2>
					<p style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)", margin: 0 }}>
						Select an image from the media library or upload a new one.
					</p>
				</div>

				{error && (
					<div
						style={{
							background: "#fef2f2",
							border: "1px solid #fca5a5",
							borderRadius: 8,
							padding: "10px 14px",
							color: "#dc2626",
							marginBottom: 16,
							fontSize: 14,
						}}
					>
						{error}
					</div>
				)}

				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 12,
						flexWrap: "wrap",
						marginBottom: 16,
					}}
				>
					<div style={{ fontSize: 13, color: "var(--color-text-muted, #6b7280)" }}>
						{items.length ? `${items.length} images available` : "No images in media library yet"}
					</div>
					<div className="pp-em-media-actions">
						<input
							ref={fileInputRef}
							type="file"
							accept="image/*"
							onChange={handleUpload}
							aria-label="Upload image"
							style={{ display: "none" }}
						/>
						<Button
							size="sm"
							loading={uploading}
							onClick={() => fileInputRef.current?.click()}
							variant="outline"
						>
							Upload Image
						</Button>
					</div>
				</div>

				{loading ? (
					<div style={{ padding: 32, display: "flex", justifyContent: "center" }}>
						<Loader />
					</div>
				) : items.length ? (
					<div className="pp-em-media-picker-grid">
						{items.map((item) => {
							const itemUrl = getPluginMediaUrl(item);
							const isSelected = selectedItem?.id === item.id;
							return (
								<button
									key={item.id}
									type="button"
									className={`pp-em-media-picker-item${isSelected ? " pp-em-media-picker-item-active" : ""}`}
									onClick={() => setSelectedItem(item)}
								>
									<img src={itemUrl} alt="" />
									<div
										style={{
											fontSize: 12,
											fontWeight: 500,
											overflow: "hidden",
											textOverflow: "ellipsis",
											whiteSpace: "nowrap",
										}}
										title={item.filename}
									>
										{item.filename}
									</div>
								</button>
							);
						})}
					</div>
				) : (
					<div
						style={{
							padding: "28px 16px",
							borderRadius: 10,
							background: "var(--color-surface-alt, #f9fafb)",
							border: "1px solid var(--color-border, #e5e7eb)",
							textAlign: "center",
							color: "var(--color-text-muted, #6b7280)",
							fontSize: 14,
						}}
					>
						Upload your first image to use it here.
					</div>
				)}

				<div
					style={{
						display: "flex",
						justifyContent: "flex-end",
						gap: 8,
						marginTop: 20,
						flexWrap: "wrap",
					}}
				>
					<Button size="sm" variant="outline" onClick={onClose}>
						Cancel
					</Button>
					<Button
						size="sm"
						onClick={() => {
							if (!selectedItem) return;
							onSelect(getPluginMediaUrl(selectedItem));
							onClose();
						}}
						disabled={!selectedItem}
					>
						Use Selected Image
					</Button>
				</div>
			</div>
		</div>
	);
}

function MediaImageField({
	value,
	onChange,
	pickerTitle,
}: {
	value: string;
	onChange: (url: string) => void;
	pickerTitle: string;
}) {
	const [pickerOpen, setPickerOpen] = React.useState(false);

	return (
		<>
			<div className="pp-em-media-field">
				{value ? (
					<div className="pp-em-media-preview">
						<img className="pp-em-media-thumb" src={value} alt="" />
						<div className="pp-em-media-meta">
							<div style={{ fontSize: 14, fontWeight: 500, marginBottom: 4 }}>Current image</div>
							<div className="pp-em-media-url">{value}</div>
						</div>
					</div>
				) : (
					<div
						style={{
							padding: "12px 14px",
							borderRadius: 8,
							border: "1px dashed var(--color-border, #d1d5db)",
							color: "var(--color-text-muted, #6b7280)",
							fontSize: 14,
						}}
					>
						No image selected.
					</div>
				)}
				<div className="pp-em-media-actions">
					<Button size="sm" onClick={() => setPickerOpen(true)}>
						{value ? "Change Image" : "Select Image"}
					</Button>
					{value && (
						<Button size="sm" variant="outline" onClick={() => onChange("")}>
							Remove Image
						</Button>
					)}
				</div>
			</div>

			<ImagePickerModal
				open={pickerOpen}
				title={pickerTitle}
				selectedUrl={value}
				onClose={() => setPickerOpen(false)}
				onSelect={onChange}
			/>
		</>
	);
}

interface ContentApiItem {
	id: string;
	slug: string | null;
	data: Record<string, unknown>;
}

interface TaxonomyTermItem {
	id: string;
	slug: string;
	label: string;
	children?: TaxonomyTermItem[];
}

interface ContentSearchSuggestion {
	id: string;
	contentType: SearchableContentType;
	title: string;
	slug: string;
	description: string;
}

function getContentItemLabel(item: ContentApiItem): string {
	const title = item.data.title;
	if (typeof title === "string" && title.trim()) return title;

	const name = item.data.name;
	if (typeof name === "string" && name.trim()) return name;

	if (item.slug) return item.slug;
	return item.id;
}

function flattenTaxonomyTerms(terms: TaxonomyTermItem[]): TaxonomyTermItem[] {
	return terms.flatMap((term) => [term, ...flattenTaxonomyTerms(term.children ?? [])]);
}

function buildSuggestionNeedle(item: ContentSearchSuggestion): string {
	return `${item.title} ${item.slug} ${item.id}`.toLowerCase();
}

// ─── Dashboard Page ───────────────────────────────────────────────────────────

function DashboardPage() {
	const [summary, setSummary] = React.useState<any>(null);
	const [recent, setRecent] = React.useState<any[]>([]);
	const [loading, setLoading] = React.useState(true);
	const [error, setError] = React.useState<string | null>(null);

	React.useEffect(() => {
		Promise.all([
			api("analytics/summary", { days: 7 }).then(parseApiResponse),
			api("analytics/recent", { limit: 10 }).then(parseApiResponse),
		])
			.then(([s, r]: [any, any]) => {
				setSummary(s);
				setRecent(r.items ?? []);
			})
			.catch((e) => setError(errMsg(e)))
			.finally(() => setLoading(false));
	}, []);

	if (loading)
		return (
			<div style={{ padding: 32, display: "flex", justifyContent: "center" }}>
				<Loader />
			</div>
		);
	if (error) return <div style={{ padding: 32, color: "#dc2626" }}>{error}</div>;

	return (
		<PageShell maxWidth={900}>
			<div style={{ marginBottom: 24 }}>
				<h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Password Protection</h1>
				<p style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)", marginTop: 4 }}>
					Last 7 days overview
				</p>
			</div>

			{/* Stat cards */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
					gap: 16,
					marginBottom: 28,
				}}
			>
				<StatCard
					label="Successful Unlocks"
					value={summary?.totals?.successfulUnlocks ?? 0}
					icon={<LockOpen size={20} weight="bold" />}
					color="#059669"
				/>
				<StatCard
					label="Failed Attempts"
					value={summary?.totals?.failedAttempts ?? 0}
					icon={<ShieldWarning size={20} weight="bold" />}
					color="#dc2626"
				/>
				<StatCard
					label="Attacker IPs"
					value={summary?.totals?.uniqueAttackerIps ?? 0}
					icon={<Globe size={20} weight="bold" />}
					color="#d97706"
				/>
				<StatCard
					label="Active Passwords"
					value={summary?.passwords?.active ?? 0}
					icon={<Key size={20} weight="bold" />}
					color="#1a56db"
				/>
			</div>

			{/* Top targeted content */}
			{summary?.topContent?.length > 0 && (
				<div style={{ ...card, marginBottom: 24 }}>
					<div style={sectionTitle}>Top Targeted Content</div>
					<TableWrap>
						<table style={table}>
							<thead>
								<tr>
									<th style={th}>Content ID</th>
									<th style={th}>Attempts</th>
								</tr>
							</thead>
							<tbody>
								{summary.topContent.map((row: any) => (
									<tr key={row.contentId}>
										<td style={td}>
											<code style={{ fontSize: 12 }}>{row.contentId}</code>
										</td>
										<td style={td}>{row.count}</td>
									</tr>
								))}
							</tbody>
						</table>
					</TableWrap>
				</div>
			)}

			{/* Recent activity */}
			<div style={card}>
				<div style={sectionTitle}>Recent Activity</div>
				{recent.length === 0 ? (
					<p style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)" }}>
						No activity yet.
					</p>
				) : (
					<TableWrap>
						<table style={table}>
							<thead>
								<tr>
									<th style={th}>Status</th>
									<th style={th}>IP Address</th>
									<th style={th}>Content</th>
									<th style={th}>When</th>
								</tr>
							</thead>
							<tbody>
								{recent.map((row: any) => (
									<tr key={row.id}>
										<td style={td}>
											<StatusBadge status={row.status} />
										</td>
										<td style={{ ...td, fontFamily: "monospace", fontSize: 13 }}>
											{row.ipAddress}
										</td>
										<td style={td}>
											<code style={{ fontSize: 12 }}>{row.contentId}</code>
										</td>
										<td style={{ ...td, color: "var(--color-text-muted, #6b7280)", fontSize: 13 }}>
											{new Date(row.createdAt).toLocaleString()}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</TableWrap>
				)}
			</div>
		</PageShell>
	);
}

// ─── Passwords Page ───────────────────────────────────────────────────────────

interface PasswordItem {
	id: string;
	contentId: string;
	contentType: string;
	label: string;
	expiresAt: string | null;
	usageLimit: number;
	usageCount: number;
	oneTime: boolean;
	active: boolean;
	hasBypassToken: boolean;
	createdAt: string;
}

interface PasswordForm {
	contentId: string;
	contentType: "site" | "page" | "post" | "category" | "homepage";
	password: string;
	label: string;
	expiresAt: string;
	usageLimit: number;
	oneTime: boolean;
	active: boolean;
}

const EMPTY_FORM: PasswordForm = {
	contentId: "global",
	contentType: "site",
	password: "",
	label: "",
	expiresAt: "",
	usageLimit: 0,
	oneTime: false,
	active: true,
};

function PasswordsPage() {
	const [items, setItems] = React.useState<PasswordItem[]>([]);
	const [loading, setLoading] = React.useState(true);
	const [saving, setSaving] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);
	const [showForm, setShowForm] = React.useState(false);
	const [editId, setEditId] = React.useState<string | null>(null);
	const [form, setForm] = React.useState<PasswordForm>(EMPTY_FORM);
	const [showPw, setShowPw] = React.useState(false);
	const [bypassInfo, setBypassInfo] = React.useState<{ id: string; token: string } | null>(null);
	const [searchResults, setSearchResults] = React.useState<ContentSearchSuggestion[]>([]);
	const [searchLoading, setSearchLoading] = React.useState(false);
	const [searchOpen, setSearchOpen] = React.useState(false);
	const searchCache = React.useRef<
		Partial<Record<SearchableContentType, ContentSearchSuggestion[]>>
	>({});

	const searchableType =
		form.contentType === "page" ||
		form.contentType === "post" ||
		form.contentType === "category" ||
		form.contentType === "homepage"
			? form.contentType
			: null;

	const loadSearchSuggestions = React.useCallback(async (contentType: SearchableContentType) => {
		const cached = searchCache.current[contentType];
		if (cached) return cached;

		const path = getContentSearchPath(contentType);
		let suggestions: ContentSearchSuggestion[] = [];
		if (contentType === "category") {
			const data = await apiGet<{ terms?: TaxonomyTermItem[] }>(path!);
			suggestions = flattenTaxonomyTerms(data.terms ?? []).map((term) => ({
				id: term.id,
				contentType,
				title: term.label,
				slug: term.slug,
				description: `/category/${term.slug}`,
			}));
		} else {
			const data = await apiGet<{ items?: ContentApiItem[] }>(path!);
			const collection = contentType === "post" ? "posts" : "pages";
			suggestions = (data.items ?? []).map((item) => ({
				id: item.id,
				contentType,
				title: getContentItemLabel(item),
				slug: item.slug ?? "",
				description: item.slug ? `/${collection}/${item.slug}` : item.id,
			}));
		}

		searchCache.current[contentType] = suggestions;
		return suggestions;
	}, []);

	const load = React.useCallback(async () => {
		setLoading(true);
		try {
			const data = (await api("passwords/list", {}).then(parseApiResponse)) as {
				items?: PasswordItem[];
			};
			setItems(data.items ?? []);
		} catch (e) {
			setError(errMsg(e));
		} finally {
			setLoading(false);
		}
	}, []);

	React.useEffect(() => {
		load();
	}, [load]);

	React.useEffect(() => {
		if (editId) return;
		if (form.contentType === "site") {
			setForm((current: PasswordForm) =>
				current.contentId === "global" ? current : { ...current, contentId: "global" },
			);
			return;
		}

		setForm((current: PasswordForm) =>
			current.contentId === "global" ? { ...current, contentId: "" } : current,
		);
	}, [editId, form.contentType]);

	React.useEffect(() => {
		if (!showForm || editId || !searchableType) {
			setSearchLoading(false);
			setSearchOpen(false);
			setSearchResults([]);
			return;
		}

		const query = form.contentId.trim().toLowerCase();
		if (!query) {
			setSearchLoading(false);
			setSearchOpen(false);
			setSearchResults([]);
			return;
		}

		let cancelled = false;
		const runSearch = async () => {
			setSearchLoading(true);
			try {
				const suggestions = await loadSearchSuggestions(searchableType);
				if (cancelled) return;

				const results = suggestions
					.filter((item) => buildSuggestionNeedle(item).includes(query))
					.slice(0, 8);

				setSearchResults(results);
				setSearchOpen(true);
			} catch (e) {
				if (cancelled) return;
				setError(errMsg(e));
				setSearchResults([]);
				setSearchOpen(false);
			} finally {
				if (!cancelled) setSearchLoading(false);
			}
		};
		const timer = window.setTimeout(runSearch, 180);

		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [editId, form.contentId, loadSearchSuggestions, searchableType, showForm]);

	const openCreate = () => {
		setEditId(null);
		setForm(EMPTY_FORM);
		setSearchResults([]);
		setSearchOpen(false);
		setShowForm(true);
	};

	const openEdit = (item: PasswordItem) => {
		setEditId(item.id);
		setForm({
			contentId: item.contentId,
			contentType: item.contentType as PasswordForm["contentType"],
			password: "",
			label: item.label,
			expiresAt: item.expiresAt ?? "",
			usageLimit: item.usageLimit,
			oneTime: item.oneTime,
			active: item.active,
		});
		setSearchResults([]);
		setSearchOpen(false);
		setShowForm(true);
	};

	const selectSearchResult = (item: ContentSearchSuggestion) => {
		setForm((current: PasswordForm) => ({
			...current,
			contentId: item.id,
			contentType: item.contentType,
		}));
		setSearchResults([]);
		setSearchOpen(false);
	};

	const handleSave = async () => {
		if (!form.label.trim()) return setError("Label is required.");
		if (!editId && !form.password.trim()) return setError("Password is required.");

		setSaving(true);
		setError(null);
		try {
			if (editId) {
				const body: any = {
					id: editId,
					label: form.label,
					expiresAt: form.expiresAt || null,
					usageLimit: form.usageLimit,
					oneTime: form.oneTime,
					active: form.active,
				};
				if (form.password) body.password = form.password;
				await api("passwords/update", body).then(parseApiResponse);
			} else {
				await api("passwords/create", {
					...form,
					expiresAt: form.expiresAt || null,
				}).then(parseApiResponse);
			}
			setShowForm(false);
			await load();
		} catch (e) {
			setError(errMsg(e));
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async (id: string) => {
		if (!confirm("Delete this password? Active sessions will still work until they expire."))
			return;
		try {
			await api("passwords/delete", { id }).then(parseApiResponse);
			await load();
		} catch (e) {
			setError(errMsg(e));
		}
	};

	const handleResetCount = async (id: string) => {
		try {
			await api("passwords/reset-count", { id }).then(parseApiResponse);
			await load();
		} catch (e) {
			setError(errMsg(e));
		}
	};

	const handleGenerateBypass = async (id: string) => {
		try {
			const data = (await api("passwords/generate-bypass", { id }).then(parseApiResponse)) as {
				bypassToken: string;
			};
			setBypassInfo({ id, token: data.bypassToken });
			await load();
		} catch (e) {
			setError(errMsg(e));
		}
	};

	const handleRevokeBypass = async (id: string) => {
		if (!confirm("Revoke bypass token? Existing secret links will stop working.")) return;
		try {
			await api("passwords/revoke-bypass", { id }).then(parseApiResponse);
			await load();
		} catch (e) {
			setError(errMsg(e));
		}
	};

	if (loading)
		return (
			<div style={{ padding: 32, display: "flex", justifyContent: "center" }}>
				<Loader />
			</div>
		);

	return (
		<PageShell maxWidth={960}>
			{/* Header */}
			<div className="pp-em-toolbar" style={{ marginBottom: 24 }}>
				<div>
					<h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Passwords</h1>
					<p style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)", marginTop: 4 }}>
						Manage access passwords for protected content
					</p>
				</div>
				<div className="pp-em-toolbar-actions">
					<Button onClick={openCreate} size="sm">
						<Plus size={15} weight="bold" /> Add Password
					</Button>
				</div>
			</div>

			{error && (
				<div
					style={{
						background: "#fef2f2",
						border: "1px solid #fca5a5",
						borderRadius: 8,
						padding: "10px 14px",
						color: "#dc2626",
						marginBottom: 16,
						fontSize: 14,
					}}
				>
					{error}
				</div>
			)}

			{/* Bypass token modal */}
			{bypassInfo && (
				<div className="pp-em-modal-overlay">
					<div className="pp-em-modal-card" style={card}>
						<button
							onClick={() => setBypassInfo(null)}
							style={{
								position: "absolute",
								top: 12,
								right: 12,
								background: "none",
								border: "none",
								cursor: "pointer",
								color: "var(--color-text-muted, #6b7280)",
							}}
						>
							<X size={18} />
						</button>
						<h2 style={{ fontSize: 18, fontWeight: 600, margin: "0 0 8px" }}>
							Bypass Token Generated
						</h2>
						<p
							style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)", marginBottom: 16 }}
						>
							Share this link to grant one-click access. Keep it secret.
						</p>
						<div
							style={{
								background: "var(--color-surface-alt, #f9fafb)",
								borderRadius: 8,
								padding: "10px 12px",
								fontFamily: "monospace",
								fontSize: 13,
								wordBreak: "break-all",
								marginBottom: 16,
								border: "1px solid var(--color-border, #e5e7eb)",
							}}
						>
							{window.location.origin}/_emdash/api/plugins/password-protected-em/bypass?token=
							{bypassInfo.token}
						</div>
						<Button
							onClick={() => {
								navigator.clipboard.writeText(
									`${window.location.origin}/_emdash/api/plugins/password-protected-em/bypass?token=${bypassInfo.token}`,
								);
							}}
							size="sm"
							variant="outline"
						>
							Copy Link
						</Button>
					</div>
				</div>
			)}

			{/* Create/Edit form */}
			{showForm && (
				<div style={{ ...card, marginBottom: 24, border: "2px solid #1a56db" }}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 20,
						}}
					>
						<h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>
							{editId ? "Edit Password" : "New Password"}
						</h2>
						<button
							onClick={() => setShowForm(false)}
							style={{
								background: "none",
								border: "none",
								cursor: "pointer",
								color: "var(--color-text-muted, #6b7280)",
							}}
						>
							<X size={18} />
						</button>
					</div>

					<FormRow label="Label" hint="e.g. Client Access, VIP Members">
						<Input
							value={form.label}
							onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
							placeholder="Client Access"
						/>
					</FormRow>

					<FormRow
						label="Content ID"
						hint={
							form.contentType === "site"
								? '"global" for site-wide protection'
								: "Start typing to search posts, pages, or categories and pick the matching content ID"
						}
					>
						<div style={{ position: "relative" }}>
							<Input
								value={form.contentId}
								onChange={(e) => {
									setForm((f) => ({ ...f, contentId: e.target.value }));
									if (!searchableType) {
										setSearchResults([]);
										setSearchOpen(false);
									}
								}}
								onFocus={() => {
									if (searchResults.length > 0) setSearchOpen(true);
								}}
								placeholder={
									form.contentType === "site" ? "global" : "Search by title, slug, or ID"
								}
								disabled={!!editId || form.contentType === "site"}
							/>
							{searchLoading && (
								<div
									style={{
										position: "absolute",
										top: "50%",
										right: 12,
										transform: "translateY(-50%)",
									}}
								>
									<Loader size="sm" />
								</div>
							)}
							{!editId &&
								searchableType &&
								searchOpen &&
								(searchLoading || form.contentId.trim()) && (
									<div
										style={{
											position: "absolute",
											top: "calc(100% + 6px)",
											left: 0,
											right: 0,
											background: "var(--color-surface, #fff)",
											border: "1px solid var(--color-border, #d1d5db)",
											borderRadius: 8,
											boxShadow: "0 10px 24px rgba(0, 0, 0, 0.12)",
											maxHeight: 260,
											overflowY: "auto",
											zIndex: 20,
										}}
									>
										{searchResults.map((item) => (
											<button
												key={`${item.contentType}:${item.id}`}
												type="button"
												onMouseDown={(event) => {
													event.preventDefault();
													selectSearchResult(item);
												}}
												style={{
													width: "100%",
													textAlign: "left",
													padding: "10px 12px",
													background: "transparent",
													border: "none",
													borderBottom: "1px solid var(--color-border-light, #f3f4f6)",
													cursor: "pointer",
												}}
											>
												<div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
												<div
													style={{
														fontSize: 12,
														color: "var(--color-text-muted, #6b7280)",
														marginTop: 2,
													}}
												>
													{item.description}
												</div>
												<div
													style={{
														fontSize: 11,
														color: "var(--color-text-muted, #9ca3af)",
														marginTop: 4,
													}}
												>
													ID: {item.id}
												</div>
											</button>
										))}
										{!searchLoading && searchResults.length === 0 && (
											<div
												style={{
													padding: "12px 14px",
													fontSize: 13,
													color: "var(--color-text-muted, #6b7280)",
												}}
											>
												No matching content found. You can still paste an exact content ID manually.
											</div>
										)}
									</div>
								)}
						</div>
					</FormRow>

					<FormRow label="Content Type">
						<select
							value={form.contentType}
							onChange={(e) =>
								setForm((f) => ({
									...f,
									contentType: e.target.value as PasswordForm["contentType"],
								}))
							}
							style={{
								width: "100%",
								padding: "6px 10px",
								borderRadius: 6,
								border: "1px solid var(--color-border, #d1d5db)",
								fontSize: 14,
								background: "var(--color-surface, #fff)",
							}}
							disabled={!!editId}
						>
							<option value="site">Site (global)</option>
							<option value="page">Page</option>
							<option value="post">Post / Article</option>
							<option value="category">Category</option>
							<option value="homepage">Homepage</option>
						</select>
					</FormRow>

					<FormRow
						label={editId ? "New Password" : "Password"}
						hint={editId ? "Leave empty to keep current password" : undefined}
					>
						<div style={{ position: "relative" }}>
							<Input
								type={showPw ? "text" : "password"}
								value={form.password}
								onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
								placeholder={editId ? "Enter new password to change" : "Enter password"}
							/>
							<button
								type="button"
								onClick={() => setShowPw((v) => !v)}
								style={{
									position: "absolute",
									right: 10,
									top: "50%",
									transform: "translateY(-50%)",
									background: "none",
									border: "none",
									cursor: "pointer",
									color: "var(--color-text-muted, #6b7280)",
								}}
							>
								{showPw ? <EyeSlash size={16} /> : <Eye size={16} />}
							</button>
						</div>
					</FormRow>

					<FormRow label="Expires At" hint="Leave empty for no expiry">
						<Input
							type="datetime-local"
							value={form.expiresAt}
							onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
						/>
					</FormRow>

					<FormRow label="Usage Limit" hint="0 = unlimited">
						<Input
							type="number"
							min={0}
							value={form.usageLimit}
							onChange={(e) =>
								setForm((f) => ({ ...f, usageLimit: parseInt(e.target.value) || 0 }))
							}
						/>
					</FormRow>

					<FormRow label="Options">
						<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
							<Toggle
								checked={form.oneTime}
								onChange={(v) => setForm((f) => ({ ...f, oneTime: v }))}
								label="One-time password (invalidated after first use)"
							/>
							<Toggle
								checked={form.active}
								onChange={(v) => setForm((f) => ({ ...f, active: v }))}
								label="Active"
							/>
						</div>
					</FormRow>

					<div className="pp-em-toolbar-actions" style={{ marginTop: 8 }}>
						<Button onClick={handleSave} disabled={saving}>
							{saving ? <Loader size="sm" /> : <Check size={15} />} Save
						</Button>
						<Button variant="outline" onClick={() => setShowForm(false)}>
							Cancel
						</Button>
					</div>
				</div>
			)}

			{/* Passwords table */}
			<div style={card}>
				{items.length === 0 ? (
					<div
						style={{
							textAlign: "center",
							padding: "40px 0",
							color: "var(--color-text-muted, #6b7280)",
						}}
					>
						<Key size={40} style={{ marginBottom: 12, opacity: 0.4 }} />
						<p style={{ fontSize: 14 }}>No passwords configured yet.</p>
						<Button onClick={openCreate} size="sm" style={{ marginTop: 12 }}>
							Add your first password
						</Button>
					</div>
				) : (
					<TableWrap>
						<table style={table}>
							<thead>
								<tr>
									<th style={th}>Label</th>
									<th style={th}>Content</th>
									<th style={th}>Type</th>
									<th style={th}>Usage</th>
									<th style={th}>Expires</th>
									<th style={th}>Status</th>
									<th style={th}>Actions</th>
								</tr>
							</thead>
							<tbody>
								{items.map((item) => (
									<tr key={item.id}>
										<td style={td}>
											<strong style={{ fontSize: 14 }}>{item.label}</strong>
											{item.oneTime && (
												<span style={{ marginLeft: 6 }}>
													<Badge>One-time</Badge>
												</span>
											)}
										</td>
										<td style={{ ...td, fontFamily: "monospace", fontSize: 12 }}>
											{item.contentId}
										</td>
										<td style={td}>
											<Badge variant="outline">{item.contentType}</Badge>
										</td>
										<td style={td}>
											{item.usageLimit > 0
												? `${item.usageCount} / ${item.usageLimit}`
												: `${item.usageCount} / ∞`}
										</td>
										<td style={{ ...td, fontSize: 13, color: "var(--color-text-muted, #6b7280)" }}>
											{item.expiresAt ? new Date(item.expiresAt).toLocaleDateString() : "Never"}
										</td>
										<td style={td}>
											{item.active ? (
												<span style={{ color: "#059669", fontSize: 13, fontWeight: 500 }}>
													Active
												</span>
											) : (
												<span style={{ color: "#6b7280", fontSize: 13 }}>Inactive</span>
											)}
										</td>
										<td style={td}>
											<div className="pp-em-actions">
												<button
													title="Edit"
													onClick={() => openEdit(item)}
													style={{
														background: "none",
														border: "none",
														cursor: "pointer",
														color: "#1a56db",
														padding: 4,
													}}
												>
													<PencilSimple size={15} />
												</button>
												<button
													title="Reset usage count"
													onClick={() => handleResetCount(item.id)}
													style={{
														background: "none",
														border: "none",
														cursor: "pointer",
														color: "#d97706",
														padding: 4,
													}}
												>
													<ArrowCounterClockwise size={15} />
												</button>
												{item.hasBypassToken ? (
													<button
														title="Revoke bypass link"
														onClick={() => handleRevokeBypass(item.id)}
														style={{
															background: "none",
															border: "none",
															cursor: "pointer",
															color: "#dc2626",
															padding: 4,
														}}
													>
														<X size={15} />
													</button>
												) : (
													<button
														title="Generate bypass link"
														onClick={() => handleGenerateBypass(item.id)}
														style={{
															background: "none",
															border: "none",
															cursor: "pointer",
															color: "#059669",
															padding: 4,
														}}
													>
														<Link size={15} />
													</button>
												)}
												<button
													title="Delete"
													onClick={() => handleDelete(item.id)}
													style={{
														background: "none",
														border: "none",
														cursor: "pointer",
														color: "#dc2626",
														padding: 4,
													}}
												>
													<Trash size={15} />
												</button>
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</TableWrap>
				)}
			</div>
		</PageShell>
	);
}

// ─── Settings Page ────────────────────────────────────────────────────────────

function SettingsPage() {
	const [settings, setSettings] = React.useState<any>(null);
	const [loading, setLoading] = React.useState(true);
	const [saving, setSaving] = React.useState(false);
	const [saved, setSaved] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);
	const [tab, setTab] = React.useState<"general" | "security" | "lockscreen" | "ip">("general");

	React.useEffect(() => {
		api("settings/get", {})
			.then(parseApiResponse)
			.then(setSettings)
			.catch((e) => setError(errMsg(e)))
			.finally(() => setLoading(false));
	}, []);

	const patch = (key: string, value: unknown) => setSettings((s: any) => ({ ...s, [key]: value }));

	const handleSave = async () => {
		setSaving(true);
		setSaved(false);
		setError(null);
		try {
			const updated = await api("settings/save", settings).then(parseApiResponse);
			setSettings(updated);
			setSaved(true);
			setTimeout(setSaved, 3000, false);
		} catch (e) {
			setError(errMsg(e));
		} finally {
			setSaving(false);
		}
	};

	if (loading)
		return (
			<div style={{ padding: 32, display: "flex", justifyContent: "center" }}>
				<Loader />
			</div>
		);
	if (!settings) return null;

	const tabStyle = (t: string): React.CSSProperties => ({
		padding: "8px 16px",
		borderRadius: 6,
		fontSize: 14,
		fontWeight: 500,
		cursor: "pointer",
		border: "none",
		background: tab === t ? "#1a56db" : "transparent",
		color: tab === t ? "#fff" : "var(--color-text, #111827)",
	});

	return (
		<PageShell maxWidth={800}>
			<div style={{ marginBottom: 24 }}>
				<h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Settings</h1>
				<p style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)", marginTop: 4 }}>
					Configure global protection, security, and the lock screen
				</p>
			</div>

			{error && (
				<div
					style={{
						background: "#fef2f2",
						border: "1px solid #fca5a5",
						borderRadius: 8,
						padding: "10px 14px",
						color: "#dc2626",
						marginBottom: 16,
						fontSize: 14,
					}}
				>
					{error}
				</div>
			)}

			{/* Tabs */}
			<div className="pp-em-tabs">
				{(["general", "security", "lockscreen", "ip"] as const).map((t) => (
					<button key={t} className="pp-em-tab" style={tabStyle(t)} onClick={() => setTab(t)}>
						{t === "general" && "General"}
						{t === "security" && "Security"}
						{t === "lockscreen" && "Lock Screen"}
						{t === "ip" && "IP Rules"}
					</button>
				))}
			</div>

			<div style={card}>
				{/* General */}
				{tab === "general" && (
					<>
						<div style={sectionTitle}>Global Protection</div>
						<FormRow label="Enable Global Lock" hint="Password-protect the entire site">
							<Toggle
								checked={settings.globalProtectionEnabled}
								onChange={(v) => patch("globalProtectionEnabled", v)}
								label="Require password for all visitors"
							/>
						</FormRow>
						<FormRow label="Maintenance Mode" hint="Show a maintenance message to all visitors">
							<Toggle
								checked={settings.maintenanceMode}
								onChange={(v) => patch("maintenanceMode", v)}
								label="Maintenance / Coming Soon mode"
							/>
						</FormRow>
						<FormRow label="Remember Me Duration" hint="Days the session cookie remains valid">
							<div className="pp-em-inline-controls">
								<Input
									type="number"
									min={0}
									max={365}
									value={settings.rememberDays}
									onChange={(e) => patch("rememberDays", parseInt(e.target.value) || 0)}
									style={{ width: 80 }}
								/>
								<span style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)" }}>
									days (0 = session only)
								</span>
							</div>
						</FormRow>
						<FormRow
							label="Redirect After Unlock"
							hint="URL to redirect to after successful unlock (optional)"
						>
							<Input
								value={settings.redirectAfterUnlock}
								onChange={(e) => patch("redirectAfterUnlock", e.target.value)}
								placeholder="https://example.com/welcome"
							/>
						</FormRow>
						<FormRow label="Email Alerts" hint="Send an alert when an IP is locked out">
							<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
								<Toggle
									checked={settings.emailAlerts}
									onChange={(v) => patch("emailAlerts", v)}
									label="Enable email alerts"
								/>
								{settings.emailAlerts && (
									<Input
										type="email"
										value={settings.alertEmail}
										onChange={(e) => patch("alertEmail", e.target.value)}
										placeholder="admin@example.com"
									/>
								)}
							</div>
						</FormRow>
					</>
				)}

				{/* Security */}
				{tab === "security" && (
					<>
						<div style={sectionTitle}>Brute-Force Protection</div>
						<FormRow label="Max Failed Attempts" hint="Attempts before IP lockout">
							<Input
								type="number"
								min={1}
								max={100}
								value={settings.maxAttempts}
								onChange={(e) => patch("maxAttempts", parseInt(e.target.value) || 5)}
								style={{ width: 80 }}
							/>
						</FormRow>
						<FormRow label="Lockout Duration" hint="Minutes an IP stays blocked">
							<div className="pp-em-inline-controls">
								<Input
									type="number"
									min={1}
									value={settings.lockoutMinutes}
									onChange={(e) => patch("lockoutMinutes", parseInt(e.target.value) || 30)}
									style={{ width: 80 }}
								/>
								<span style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)" }}>
									minutes
								</span>
							</div>
						</FormRow>

						<div style={{ ...sectionTitle, marginTop: 24 }}>reCAPTCHA v2/v3</div>
						<FormRow label="Enable reCAPTCHA">
							<Toggle
								checked={settings.recaptchaEnabled}
								onChange={(v) => patch("recaptchaEnabled", v)}
								label="Require CAPTCHA on unlock form"
							/>
						</FormRow>
						{settings.recaptchaEnabled && (
							<>
								<FormRow label="Site Key">
									<Input
										value={settings.recaptchaSiteKey}
										onChange={(e) => patch("recaptchaSiteKey", e.target.value)}
										placeholder="6Le..."
									/>
								</FormRow>
								<FormRow label="Secret Key">
									<Input
										type="password"
										value={settings.recaptchaSecretKey}
										onChange={(e) => patch("recaptchaSecretKey", e.target.value)}
										placeholder="6Le..."
									/>
								</FormRow>
							</>
						)}

						<div style={{ ...sectionTitle, marginTop: 24 }}>hCaptcha</div>
						<FormRow label="Enable hCaptcha">
							<Toggle
								checked={settings.hcaptchaEnabled}
								onChange={(v) => patch("hcaptchaEnabled", v)}
								label="Require hCaptcha on unlock form"
							/>
						</FormRow>
						{settings.hcaptchaEnabled && (
							<>
								<FormRow label="Site Key">
									<Input
										value={settings.hcaptchaSiteKey}
										onChange={(e) => patch("hcaptchaSiteKey", e.target.value)}
										placeholder="xxxxxxxx-..."
									/>
								</FormRow>
								<FormRow label="Secret Key">
									<Input
										type="password"
										value={settings.hcaptchaSecretKey}
										onChange={(e) => patch("hcaptchaSecretKey", e.target.value)}
										placeholder="ES_..."
									/>
								</FormRow>
							</>
						)}
					</>
				)}

				{/* Lock Screen */}
				{tab === "lockscreen" && (
					<>
						<div style={sectionTitle}>Appearance</div>
						<FormRow label="Page Title">
							<Input
								value={settings.lockScreenTitle}
								onChange={(e) => patch("lockScreenTitle", e.target.value)}
								placeholder="Protected Content"
							/>
						</FormRow>
						<FormRow label="Logo Image" hint="Select or upload a logo from the media library">
							<MediaImageField
								value={settings.lockScreenLogo}
								onChange={(url) => patch("lockScreenLogo", url)}
								pickerTitle="Select Logo Image"
							/>
						</FormRow>
						<FormRow
							label="Background Image"
							hint="Select or upload a background image from the media library"
						>
							<MediaImageField
								value={settings.lockScreenBgImage}
								onChange={(url) => patch("lockScreenBgImage", url)}
								pickerTitle="Select Background Image"
							/>
						</FormRow>
						<FormRow label="Background Color">
							<div className="pp-em-inline-controls">
								<input
									type="color"
									value={settings.lockScreenBgColor}
									onChange={(e) => patch("lockScreenBgColor", e.target.value)}
									style={{
										width: 40,
										height: 32,
										border: "none",
										borderRadius: 4,
										cursor: "pointer",
									}}
								/>
								<Input
									value={settings.lockScreenBgColor}
									onChange={(e) => patch("lockScreenBgColor", e.target.value)}
									placeholder="#ffffff"
									style={{ width: 120 }}
								/>
							</div>
						</FormRow>
						<FormRow label="Button Color">
							<div className="pp-em-inline-controls">
								<input
									type="color"
									value={settings.lockScreenBtnColor}
									onChange={(e) => patch("lockScreenBtnColor", e.target.value)}
									style={{
										width: 40,
										height: 32,
										border: "none",
										borderRadius: 4,
										cursor: "pointer",
									}}
								/>
								<Input
									value={settings.lockScreenBtnColor}
									onChange={(e) => patch("lockScreenBtnColor", e.target.value)}
									placeholder="#1a56db"
									style={{ width: 120 }}
								/>
							</div>
						</FormRow>
						<FormRow label="Font Color">
							<div className="pp-em-inline-controls">
								<input
									type="color"
									value={settings.lockScreenFontColor}
									onChange={(e) => patch("lockScreenFontColor", e.target.value)}
									style={{
										width: 40,
										height: 32,
										border: "none",
										borderRadius: 4,
										cursor: "pointer",
									}}
								/>
								<Input
									value={settings.lockScreenFontColor}
									onChange={(e) => patch("lockScreenFontColor", e.target.value)}
									placeholder="#111827"
									style={{ width: 120 }}
								/>
							</div>
						</FormRow>
						<FormRow label="Dark Mode">
							<Toggle
								checked={settings.darkMode}
								onChange={(v) => patch("darkMode", v)}
								label="Use dark theme"
							/>
						</FormRow>
						<FormRow label="Custom CSS" hint="Injected into the lock screen page">
							<textarea
								value={settings.customCss}
								onChange={(e) => patch("customCss", e.target.value)}
								placeholder="/* custom CSS */"
								rows={6}
								style={{
									width: "100%",
									padding: "8px 10px",
									borderRadius: 6,
									border: "1px solid var(--color-border, #d1d5db)",
									fontSize: 13,
									fontFamily: "monospace",
									resize: "vertical",
									background: "var(--color-surface, #fff)",
									boxSizing: "border-box",
								}}
							/>
						</FormRow>

						{/* Live preview */}
						<div style={{ ...sectionTitle, marginTop: 24 }}>Preview</div>
						<div
							className="pp-em-preview-shell"
							style={{
								background: settings.lockScreenBgImage
									? `url(${settings.lockScreenBgImage}) center/cover`
									: settings.lockScreenBgColor,
								borderRadius: 10,
								display: "flex",
								justifyContent: "center",
							}}
						>
							<div
								className="pp-em-preview-card"
								style={{
									background: settings.darkMode ? "#1f2937" : "#fff",
									borderRadius: 12,
									padding: "32px 28px",
									boxShadow: "0 4px 24px rgba(0,0,0,0.15)",
									textAlign: "center",
								}}
							>
								{settings.lockScreenLogo && (
									<img
										src={settings.lockScreenLogo}
										alt="Logo"
										style={{ height: 48, marginBottom: 16, objectFit: "contain" }}
									/>
								)}
								<Lock
									size={36}
									style={{ color: settings.lockScreenBtnColor, marginBottom: 12 }}
									weight="fill"
								/>
								<h2
									style={{
										fontSize: 18,
										fontWeight: 700,
										margin: "0 0 8px",
										color: settings.lockScreenFontColor,
									}}
								>
									{settings.lockScreenTitle || "Protected Content"}
								</h2>
								<p
									style={{
										fontSize: 13,
										color: settings.darkMode ? "#9ca3af" : "#6b7280",
										marginBottom: 20,
									}}
								>
									Enter the password to continue
								</p>
								<input
									type="password"
									placeholder="Password"
									disabled
									style={{
										width: "100%",
										padding: "9px 12px",
										borderRadius: 7,
										border: "1px solid #d1d5db",
										fontSize: 14,
										marginBottom: 10,
										boxSizing: "border-box",
									}}
								/>
								<button
									disabled
									style={{
										width: "100%",
										padding: "10px",
										borderRadius: 7,
										background: settings.lockScreenBtnColor,
										color: "#fff",
										fontSize: 14,
										fontWeight: 600,
										border: "none",
										cursor: "pointer",
									}}
								>
									Unlock
								</button>
							</div>
						</div>
					</>
				)}

				{/* IP Rules */}
				{tab === "ip" && (
					<>
						<div style={sectionTitle}>IP Whitelist</div>
						<p
							style={{ fontSize: 13, color: "var(--color-text-muted, #6b7280)", marginBottom: 12 }}
						>
							Whitelisted IPs bypass all password checks. One IP per line.
						</p>
						<textarea
							value={(settings.ipWhitelist ?? []).join("\n")}
							onChange={(e) =>
								patch(
									"ipWhitelist",
									e.target.value
										.split("\n")
										.map((s: string) => s.trim())
										.filter(Boolean),
								)
							}
							rows={5}
							placeholder="192.168.1.1&#10;10.0.0.0/24"
							style={{
								width: "100%",
								padding: "8px 10px",
								borderRadius: 6,
								border: "1px solid var(--color-border, #d1d5db)",
								fontSize: 13,
								fontFamily: "monospace",
								resize: "vertical",
								background: "var(--color-surface, #fff)",
								marginBottom: 24,
								boxSizing: "border-box",
							}}
						/>

						<div style={sectionTitle}>IP Blacklist</div>
						<p
							style={{ fontSize: 13, color: "var(--color-text-muted, #6b7280)", marginBottom: 12 }}
						>
							Blacklisted IPs are permanently blocked. One IP per line.
						</p>
						<textarea
							value={(settings.ipBlacklist ?? []).join("\n")}
							onChange={(e) =>
								patch(
									"ipBlacklist",
									e.target.value
										.split("\n")
										.map((s: string) => s.trim())
										.filter(Boolean),
								)
							}
							rows={5}
							placeholder="1.2.3.4&#10;5.6.7.8"
							style={{
								width: "100%",
								padding: "8px 10px",
								borderRadius: 6,
								border: "1px solid var(--color-border, #d1d5db)",
								fontSize: 13,
								fontFamily: "monospace",
								resize: "vertical",
								background: "var(--color-surface, #fff)",
								boxSizing: "border-box",
							}}
						/>
					</>
				)}
			</div>

			{/* Save bar */}
			<div className="pp-em-save-bar">
				<Button onClick={handleSave} disabled={saving}>
					{saving ? <Loader size="sm" /> : <Check size={15} />} Save Settings
				</Button>
				{saved && (
					<span
						style={{
							color: "#059669",
							fontSize: 14,
							display: "flex",
							alignItems: "center",
							gap: 6,
						}}
					>
						<CheckCircle size={16} weight="fill" /> Saved
					</span>
				)}
			</div>
		</PageShell>
	);
}

// ─── Logs Page ────────────────────────────────────────────────────────────────

function LogsPage() {
	const [items, setItems] = React.useState<any[]>([]);
	const [loading, setLoading] = React.useState(true);
	const [error, setError] = React.useState<string | null>(null);
	const [statusFilter, setStatusFilter] = React.useState<"all" | "success" | "fail">("all");
	const [ipFilter, setIpFilter] = React.useState("");
	const [exporting, setExporting] = React.useState(false);

	const load = React.useCallback(async () => {
		setLoading(true);
		try {
			const data = (await api("logs/list", {
				status: statusFilter,
				ipAddress: ipFilter || undefined,
				limit: 200,
			}).then(parseApiResponse)) as { items?: any[] };
			setItems(data.items ?? []);
		} catch (e) {
			setError(errMsg(e));
		} finally {
			setLoading(false);
		}
	}, [statusFilter, ipFilter]);

	React.useEffect(() => {
		load();
	}, [load]);

	const handleExport = async () => {
		setExporting(true);
		try {
			const data = (await api("logs/export", { status: statusFilter }).then(parseApiResponse)) as {
				csv: string;
			};
			const blob = new Blob([data.csv], { type: "text/csv" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `access-logs-${new Date().toISOString().slice(0, 10)}.csv`;
			a.click();
			URL.revokeObjectURL(url);
		} catch (e) {
			setError(errMsg(e));
		} finally {
			setExporting(false);
		}
	};

	const handleClear = async () => {
		if (!confirm("Clear all access logs? This cannot be undone.")) return;
		try {
			await api("logs/clear", {}).then(parseApiResponse);
			await load();
		} catch (e) {
			setError(errMsg(e));
		}
	};

	return (
		<PageShell maxWidth={1000}>
			<div className="pp-em-toolbar" style={{ marginBottom: 24 }}>
				<div>
					<h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Access Logs</h1>
					<p style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)", marginTop: 4 }}>
						Showing {items.length} records
					</p>
				</div>
				<div className="pp-em-toolbar-actions">
					<Button size="sm" variant="outline" onClick={handleExport} disabled={exporting}>
						<Download size={14} /> Export CSV
					</Button>
					<Button size="sm" variant="outline" onClick={handleClear}>
						<Trash size={14} /> Clear Logs
					</Button>
				</div>
			</div>

			{error && (
				<div
					style={{
						background: "#fef2f2",
						border: "1px solid #fca5a5",
						borderRadius: 8,
						padding: "10px 14px",
						color: "#dc2626",
						marginBottom: 16,
						fontSize: 14,
					}}
				>
					{error}
				</div>
			)}

			{/* Filters */}
			<div className="pp-em-filter-bar">
				<Funnel size={16} style={{ color: "var(--color-text-muted, #6b7280)" }} />
				<select
					value={statusFilter}
					onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
					style={{
						padding: "6px 10px",
						borderRadius: 6,
						border: "1px solid var(--color-border, #d1d5db)",
						fontSize: 14,
						background: "var(--color-surface, #fff)",
					}}
				>
					<option value="all">All statuses</option>
					<option value="success">Successful only</option>
					<option value="fail">Failed only</option>
				</select>
				<Input
					value={ipFilter}
					onChange={(e) => setIpFilter(e.target.value)}
					placeholder="Filter by IP…"
					className="pp-em-filter-input"
				/>
			</div>

			{loading ? (
				<div style={{ padding: 32, display: "flex", justifyContent: "center" }}>
					<Loader />
				</div>
			) : (
				<div style={card}>
					{items.length === 0 ? (
						<p
							style={{ fontSize: 14, color: "var(--color-text-muted, #6b7280)", padding: "20px 0" }}
						>
							No log entries match the current filter.
						</p>
					) : (
						<TableWrap>
							<table style={table}>
								<thead>
									<tr>
										<th style={th}>Status</th>
										<th style={th}>IP Address</th>
										<th style={th}>Content</th>
										<th style={th}>User Agent</th>
										<th style={th}>Time</th>
									</tr>
								</thead>
								<tbody>
									{items.map((row) => (
										<tr key={row.id}>
											<td style={td}>
												<StatusBadge status={row.status} />
											</td>
											<td style={{ ...td, fontFamily: "monospace", fontSize: 13 }}>
												{row.ipAddress}
											</td>
											<td style={td}>
												<code style={{ fontSize: 12 }}>{row.contentId}</code>
											</td>
											<td
												style={{
													...td,
													maxWidth: 280,
													overflow: "hidden",
													textOverflow: "ellipsis",
													whiteSpace: "nowrap",
													fontSize: 12,
													color: "var(--color-text-muted, #6b7280)",
												}}
											>
												{row.userAgent}
											</td>
											<td
												style={{
													...td,
													fontSize: 13,
													color: "var(--color-text-muted, #6b7280)",
													whiteSpace: "nowrap",
												}}
											>
												{new Date(row.createdAt).toLocaleString()}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</TableWrap>
					)}
				</div>
			)}
		</PageShell>
	);
}

// ─── Dashboard Widget ─────────────────────────────────────────────────────────

function ProtectionSummaryWidget() {
	const [summary, setSummary] = React.useState<any>(null);
	const [loading, setLoading] = React.useState(true);
	const [settings, setSettings] = React.useState<any>(null);

	React.useEffect(() => {
		Promise.all([
			api("analytics/summary", { days: 1 }).then(parseApiResponse),
			api("settings/get", {}).then(parseApiResponse),
		])
			.then(([s, st]: [any, any]) => {
				setSummary(s);
				setSettings(st);
			})
			.finally(() => setLoading(false));
	}, []);

	if (loading) return <Loader />;

	const isEnabled = settings?.globalProtectionEnabled || settings?.maintenanceMode;

	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
			<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
				{isEnabled ? (
					<>
						<Lock size={18} weight="fill" style={{ color: "#1a56db" }} />
						<span style={{ fontSize: 14, fontWeight: 500 }}>Site is protected</span>
					</>
				) : (
					<>
						<LockOpen size={18} weight="fill" style={{ color: "#6b7280" }} />
						<span
							style={{ fontSize: 14, fontWeight: 500, color: "var(--color-text-muted, #6b7280)" }}
						>
							Protection inactive
						</span>
					</>
				)}
			</div>
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
					gap: 10,
				}}
			>
				<div
					style={{
						textAlign: "center",
						padding: "12px 8px",
						background: "var(--color-surface-alt, #f9fafb)",
						borderRadius: 8,
					}}
				>
					<div style={{ fontSize: 20, fontWeight: 700, color: "#059669" }}>
						{summary?.totals?.successfulUnlocks ?? 0}
					</div>
					<div style={{ fontSize: 12, color: "var(--color-text-muted, #6b7280)" }}>
						Unlocks today
					</div>
				</div>
				<div
					style={{
						textAlign: "center",
						padding: "12px 8px",
						background: "var(--color-surface-alt, #f9fafb)",
						borderRadius: 8,
					}}
				>
					<div style={{ fontSize: 20, fontWeight: 700, color: "#dc2626" }}>
						{summary?.totals?.failedAttempts ?? 0}
					</div>
					<div style={{ fontSize: 12, color: "var(--color-text-muted, #6b7280)" }}>
						Failed today
					</div>
				</div>
			</div>
		</div>
	);
}

// ─── Export ───────────────────────────────────────────────────────────────────

export const pages: PluginAdminExports["pages"] = {
	"/": () => <DashboardPage />,
	"/passwords": () => <PasswordsPage />,
	"/settings": () => <SettingsPage />,
	"/logs": () => <LogsPage />,
};

export const widgets: PluginAdminExports["widgets"] = {
	"protection-summary": () => <ProtectionSummaryWidget />,
};
