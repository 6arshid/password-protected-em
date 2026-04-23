import type { PageFragmentContribution, PageFragmentHandler, PluginContext } from "emdash";

import { getPageContentId, getSettings, isContentProtected } from "./protection.js";
import type { PasswordProtectedStorage } from "./storage.js";

const LOCK_STYLE = `
html[data-pp-em-locked="1"] {
	overflow: hidden;
}
html[data-pp-em-locked="1"] body {
	overflow: hidden;
}
html[data-pp-em-locked="1"] body > *:not(#pp-em-lock-root):not(script) {
	visibility: hidden !important;
}
#pp-em-lock-root[hidden] {
	display: none !important;
}
`;

function escapeHtml(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

function escapeForScript(value: string): string {
	return JSON.stringify(value).slice(1, -1);
}

function buildBootScript(): string {
	return (
		String.raw`(() => {
const root = document.documentElement;
root.dataset.ppEmLocked = "1";
if (!document.getElementById("pp-em-lock-style")) {
	const style = document.createElement("style");
	style.id = "pp-em-lock-style";
	style.textContent = ` +
		JSON.stringify(LOCK_STYLE) +
		String.raw`;
document.head.appendChild(style);
}
})();`
	);
}

const LOCK_SCREEN_LAYOUT_STYLE = `
#pp-em-lock-root,
#pp-em-lock-root * {
	box-sizing: border-box;
}

#pp-em-lock-root {
	overflow: auto;
}

#pp-em-lock-card {
	width: min(100%, 420px);
	border-radius: 20px;
	background: rgba(255,255,255,0.94);
	padding: 28px;
	box-shadow: 0 24px 80px rgba(0,0,0,0.2);
	backdrop-filter: blur(14px);
}

#pp-em-lock-heading {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

#pp-em-lock-title {
	margin: 0;
	font-size: 28px;
	line-height: 1.1;
}

#pp-em-lock-form {
	display: grid;
	gap: 12px;
	margin-top: 20px;
}

#pp-em-lock-password {
	width: 100%;
	border: 1px solid #d4d4d8;
	border-radius: 12px;
	padding: 12px 14px;
	font: inherit;
}

#pp-em-lock-submit {
	border: 0;
	border-radius: 999px;
	padding: 12px 16px;
	font: inherit;
	font-weight: 600;
	cursor: pointer;
	width: 100%;
}

@media (max-width: 640px) {
	#pp-em-lock-root {
		padding: 16px !important;
		align-items: start !important;
	}

	#pp-em-lock-card {
		padding: 22px 18px;
		border-radius: 16px;
	}

	#pp-em-lock-title {
		font-size: 24px;
	}
}
`;

export function buildMarkup(settings: Awaited<ReturnType<typeof getSettings>>): string {
	const background = settings.lockScreenBgImage
		? `background-image:url('${escapeHtml(settings.lockScreenBgImage)}');background-size:cover;background-position:center;`
		: `background:${escapeHtml(settings.lockScreenBgColor)};`;
	const customCss = settings.customCss
		? `<style>${settings.customCss.replaceAll("</style", "<\\/style")}</style>`
		: "";

	return `
<div
	id="pp-em-lock-root"
	style="position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;${background}"
>
	<style>${LOCK_SCREEN_LAYOUT_STYLE}</style>
	${customCss}
	<div id="pp-em-lock-card" style="color:${escapeHtml(settings.lockScreenFontColor)};">
		<div id="pp-em-lock-heading">
			<h1 id="pp-em-lock-title">${escapeHtml(settings.lockScreenTitle)}</h1>
			<p style="margin:0;color:${escapeHtml(settings.lockScreenFontColor)}cc;">Enter the password to continue.</p>
		</div>
		<form id="pp-em-lock-form">
			<label style="display:grid;gap:6px;font-size:14px;">
				<span>Password</span>
				<input
					id="pp-em-lock-password"
					name="password"
					type="password"
					autocomplete="current-password"
					required
				/>
			</label>
			<label style="display:flex;align-items:center;gap:10px;font-size:14px;">
				<input id="pp-em-lock-remember" name="remember" type="checkbox" />
				<span>Remember this device</span>
			</label>
			<p id="pp-em-lock-error" hidden style="margin:0;border-radius:12px;background:#fef2f2;color:#b91c1c;padding:10px 12px;font-size:14px;"></p>
			<button
				id="pp-em-lock-submit"
				type="submit"
				style="background:${escapeHtml(settings.lockScreenBtnColor)};color:#fff;"
			>
				Unlock
			</button>
		</form>
	</div>
</div>`;
}

function buildRuntimeScript(contentId: string): string {
	return (
		String.raw`(() => {
const config = {
	apiBase: "/_emdash/api/plugins/password-protected-em",
	contentId: "` +
		escapeForScript(contentId) +
		String.raw`",
	tokenKey: "pp-em:session-token",
};
const overlay = document.getElementById("pp-em-lock-root");
const form = document.getElementById("pp-em-lock-form");
const passwordInput = document.getElementById("pp-em-lock-password");
const rememberInput = document.getElementById("pp-em-lock-remember");
const errorBox = document.getElementById("pp-em-lock-error");
const submitButton = document.getElementById("pp-em-lock-submit");
const root = document.documentElement;

if (!overlay || !(form instanceof HTMLFormElement) || !(passwordInput instanceof HTMLInputElement)) {
	return;
}

function getToken() {
	try {
		return window.localStorage.getItem(config.tokenKey);
	} catch {
		return null;
	}
}

function setToken(token) {
	try {
		window.localStorage.setItem(config.tokenKey, token);
	} catch {
		// Ignore storage failures.
	}
}

function clearToken() {
	try {
		window.localStorage.removeItem(config.tokenKey);
	} catch {
		// Ignore storage failures.
	}
}

function setError(message) {
	if (!(errorBox instanceof HTMLElement)) return;
	if (!message) {
		errorBox.hidden = true;
		errorBox.textContent = "";
		return;
	}
	errorBox.hidden = false;
	errorBox.textContent = message;
}

function unlockPage() {
	root.dataset.ppEmLocked = "0";
	overlay.hidden = true;
}

function lockPage() {
	root.dataset.ppEmLocked = "1";
	overlay.hidden = false;
}

async function post(path, body) {
	const response = await fetch(config.apiBase + path, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify(body),
	});
	const payload = await response.json().catch(() => ({}));
	if (!response.ok || payload.success === false) {
		throw new Error(payload.error?.message || "Request failed");
	}
	return payload.data ?? payload;
}

async function syncStatus() {
	try {
		const status = await post("/status", {
			contentId: config.contentId,
			sessionToken: getToken() || undefined,
		});
		if (!status.protected || status.unlocked) {
			unlockPage();
			return;
		}
		lockPage();
	} catch {
		lockPage();
	}
}

form.addEventListener("submit", async (event) => {
	event.preventDefault();
	setError("");
	if (submitButton instanceof HTMLButtonElement) submitButton.disabled = true;
	try {
		const result = await post("/unlock", {
			contentId: config.contentId,
			password: passwordInput.value,
			rememberMe: rememberInput instanceof HTMLInputElement ? rememberInput.checked : false,
			sessionToken: getToken() || undefined,
		});
		if (result.token) setToken(result.token);
		if (result.partial) {
			lockPage();
			setError(
				result.remainingPasswords > 0
					? String(result.remainingPasswords) + " more password(s) required."
					: "Additional password required.",
			);
			passwordInput.value = "";
			return;
		}
		unlockPage();
		passwordInput.value = "";
		if (result.redirectUrl) {
			window.location.assign(result.redirectUrl);
		}
	} catch (error) {
		clearToken();
		lockPage();
		setError(error instanceof Error ? error.message : "Failed to unlock.");
	} finally {
		if (submitButton instanceof HTMLButtonElement) submitButton.disabled = false;
	}
});

void syncStatus();
})();`
	);
}

export const lockScreenFragmentsHandler: PageFragmentHandler = async ({ page }, ctx) => {
	const pluginCtx = ctx as PluginContext<PasswordProtectedStorage>;
	const contentId = getPageContentId(page);
	if (!(await isContentProtected(pluginCtx, contentId))) return null;

	const settings = await getSettings(pluginCtx);

	return [
		{
			kind: "inline-script",
			placement: "body:start",
			code: buildBootScript(),
			key: "pp-em-lock-boot",
		},
		{
			kind: "html",
			placement: "body:start",
			html: buildMarkup(settings),
			key: "pp-em-lock-markup",
		},
		{
			kind: "inline-script",
			placement: "body:start",
			code: buildRuntimeScript(contentId),
			key: "pp-em-lock-runtime",
		},
	] satisfies PageFragmentContribution[];
};
