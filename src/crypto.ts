/**
 * Password hashing and verification using the Web Crypto API (PBKDF2-SHA-256).
 * Works in Node.js 16+ and Cloudflare Workers — no native add-ons required.
 */

const ITERATIONS = 100_000;
const KEY_LENGTH = 32; // 256 bits

export async function hashPassword(plaintext: string): Promise<string> {
	const enc = new TextEncoder();
	const salt = crypto.getRandomValues(new Uint8Array(16));

	const key = await crypto.subtle.importKey("raw", enc.encode(plaintext), "PBKDF2", false, [
		"deriveBits",
	]);
	const bits = await crypto.subtle.deriveBits(
		{ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: ITERATIONS },
		key,
		KEY_LENGTH * 8,
	);

	const saltHex = toHex(salt);
	const hashHex = toHex(new Uint8Array(bits));
	return `pbkdf2:${ITERATIONS}:${saltHex}:${hashHex}`;
}

export async function verifyPassword(plaintext: string, stored: string): Promise<boolean> {
	const parts = stored.split(":");
	if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;

	const iterations = parseInt(parts[1]!, 10);
	const salt = fromHex(parts[2]!);
	const expected = parts[3]!;

	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey("raw", enc.encode(plaintext), "PBKDF2", false, [
		"deriveBits",
	]);
	const bits = await crypto.subtle.deriveBits(
		{ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
		key,
		KEY_LENGTH * 8,
	);

	return toHex(new Uint8Array(bits)) === expected;
}

export function generateToken(): string {
	return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

function toHex(buf: Uint8Array): string {
	return Array.from(buf)
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

function fromHex(hex: string): Uint8Array {
	const bytes = hex.match(/.{2}/g) ?? [];
	return new Uint8Array(bytes.map((b) => parseInt(b, 16)));
}
