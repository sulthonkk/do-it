import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import {
	deleteCookie,
	getCookie,
	getRequestHeader,
	setCookie,
} from "@tanstack/react-start/server";
import {
	minimumPasswordLength,
	passwordLengthMessage,
} from "../password-policy";
import { updateDocument, validateSave } from "../planner";
import { sanitizePhoto, selectPrivatePhoto } from "./photo";

interface DatabaseEnv {
	DB: D1Database;
}
const db = () => (env as unknown as DatabaseEnv).DB;
const cookieName = "doit_session";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const expiration = 60 * 60 * 24 * 30;
const encoder = new TextEncoder();
const loginWindowMs = 15 * 60 * 1000;
const signupWindowMs = 60 * 60 * 1000;

function hex(bytes: Uint8Array) {
	return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function unhex(value: string) {
	return new Uint8Array(
		value.match(/../gu)?.map((pair) => Number.parseInt(pair, 16)) || []
	);
}
async function sha256(value: string) {
	return hex(
		new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))
	);
}
async function passwordHash(password: string, salt: string) {
	const key = await crypto.subtle.importKey(
		"raw",
		encoder.encode(password),
		"PBKDF2",
		false,
		["deriveBits"]
	);
	return hex(
		new Uint8Array(
			await crypto.subtle.deriveBits(
				{
					name: "PBKDF2",
					salt: unhex(salt),
					iterations: 100_000,
					hash: "SHA-256",
				},
				key,
				256
			)
		)
	);
}
function sessionCookie(token: string) {
	setCookie(cookieName, token, {
		httpOnly: true,
		secure: true,
		sameSite: "lax",
		path: "/",
		maxAge: expiration,
	});
}
async function userId() {
	const token = getCookie(cookieName);
	if (!token) {
		return null;
	}
	const row = await db()
		.prepare(
			"SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?"
		)
		.bind(await sha256(token), Date.now())
		.first<{ user_id: string }>();
	return row?.user_id || null;
}
async function beginSession(id: string) {
	const token = hex(crypto.getRandomValues(new Uint8Array(32)));
	await db()
		.prepare(
			"INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)"
		)
		.bind(await sha256(token), id, Date.now() + expiration * 1000)
		.run();
	sessionCookie(token);
}
async function recordAttempt(key: string, limit: number, windowMs: number) {
	const now = Date.now();
	const row = await db()
		.prepare("SELECT attempts, reset_at FROM auth_attempts WHERE key = ?")
		.bind(key)
		.first<{ attempts: number; reset_at: number }>();
	if (row && row.reset_at > now && row.attempts >= limit) {
		throw new Error("Too many attempts. Please try again later.");
	}
	if (row && row.reset_at <= now) {
		await db()
			.prepare("DELETE FROM auth_attempts WHERE key = ?")
			.bind(key)
			.run();
	}
	await db()
		.prepare(
			"INSERT INTO auth_attempts (key, attempts, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET attempts = attempts + 1"
		)
		.bind(key, now + windowMs)
		.run();
}
export const getAccount = createServerFn({ method: "GET" }).handler(
	async () => {
		const id = await userId();
		if (!id) {
			return null;
		}
		return await db()
			.prepare("SELECT id, email FROM users WHERE id = ?")
			.bind(id)
			.first<{ id: string; email: string }>();
	}
);
export const register = createServerFn({ method: "POST" })
	.validator((input: { email: string; password: string }) => input)
	.handler(async ({ data }) => {
		const email = data.email.trim().toLowerCase();
		if (!emailPattern.test(email)) {
			throw new Error("Enter a valid email address.");
		}
		if (data.password.length < minimumPasswordLength) {
			throw new Error(passwordLengthMessage);
		}
		const address = getRequestHeader("cf-connecting-ip") || "local";
		await recordAttempt(`signup:${await sha256(address)}`, 5, signupWindowMs);
		const id = crypto.randomUUID();
		const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
		try {
			await db().batch([
				db()
					.prepare(
						"INSERT INTO users (id, email, password_hash, password_salt) VALUES (?, ?, ?, ?)"
					)
					.bind(id, email, await passwordHash(data.password, salt), salt),
				db()
					.prepare("INSERT INTO user_data (user_id, document) VALUES (?, ?)")
					.bind(
						id,
						JSON.stringify({ goals: [], tasks: [], reviews: {}, positions: {} })
					),
			]);
		} catch (cause) {
			if (
				cause instanceof Error &&
				cause.message.includes("UNIQUE constraint failed: users.email")
			) {
				throw new Error("This email is already registered.", { cause });
			}
			throw new Error("Could not create your account. Please try again.", {
				cause,
			});
		}
		await beginSession(id);
		return { id, email };
	});
export const login = createServerFn({ method: "POST" })
	.validator((input: { email: string; password: string }) => input)
	.handler(async ({ data }) => {
		const email = data.email.trim().toLowerCase();
		const attemptKey = `login:${await sha256(email)}`;
		await recordAttempt(attemptKey, 5, loginWindowMs);
		const row = await db()
			.prepare(
				"SELECT id, email, password_hash, password_salt FROM users WHERE email = ?"
			)
			.bind(email)
			.first<{
				id: string;
				email: string;
				password_hash: string;
				password_salt: string;
			}>();
		if (
			!row ||
			(await passwordHash(data.password, row.password_salt)) !==
				row.password_hash
		) {
			throw new Error("Incorrect email or password.");
		}
		await beginSession(row.id);
		await db()
			.prepare("DELETE FROM auth_attempts WHERE key = ?")
			.bind(attemptKey)
			.run();
		return { id: row.id, email: row.email };
	});
export const logout = createServerFn({ method: "POST" }).handler(async () => {
	const token = getCookie(cookieName);
	if (token) {
		await db()
			.prepare("DELETE FROM sessions WHERE token_hash = ?")
			.bind(await sha256(token))
			.run();
	}
	deleteCookie(cookieName, { path: "/" });
	return true;
});
export const getDocument = createServerFn({ method: "GET" }).handler(
	async () => {
		const id = await userId();
		if (!id) {
			throw new Error("Please sign in.");
		}
		return await db()
			.prepare("SELECT document, version FROM user_data WHERE user_id = ?")
			.bind(id)
			.first<{ document: string; version: number }>();
	}
);
export const saveDocument = createServerFn({ method: "POST" })
	.validator(validateSave)
	.handler(async ({ data }) => {
		const id = await userId();
		if (!id) {
			throw new Error("Please sign in.");
		}
		if (id !== data.accountId) {
			throw new Error("Account changed. Reload before saving.");
		}
		const result = await db()
			.prepare(
				`${updateDocument} AND EXISTS (SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='validate_memory_photo')`
			)
			.bind(data.document, id, data.version)
			.run();
		if (!result.meta.changes) {
			throw new Error(
				"Data changed on another device. Reload before saving again."
			);
		}
		return data.version + 1;
	});

export const storePhoto = createServerFn({ method: "POST" })
	.validator((input: { account: string; image: string }) => input)
	.handler(async ({ data }) => {
		const owner = await userId();
		if (!owner || owner !== data.account) {
			throw new Error("Sign in again.");
		}
		const jpeg = sanitizePhoto(data.image);
		const id = crypto.randomUUID();
		await db()
			.prepare("INSERT INTO private_images(id,user_id,jpeg) VALUES(?,?,?)")
			.bind(id, owner, jpeg)
			.run();
		return id;
	});
export const readPhoto = createServerFn({ method: "POST" })
	.validator((input: string) => input)
	.handler(async ({ data }) => {
		const owner = await userId();
		if (!owner || typeof data !== "string") {
			return null;
		}
		return await db()
			.prepare(selectPrivatePhoto)
			.bind(owner, data)
			.first<string>("jpeg");
	});

export const readPlanChanges = createServerFn({ method: "POST" })
	.validator((month: string) => {
		if (
			typeof month !== "string" ||
			month.length !== 7 ||
			Number.isNaN(Date.parse(`${month}-01`))
		) {
			throw new Error("Invalid month.");
		}
		return month;
	})
	.handler(async ({ data }) => {
		const owner = await userId();
		if (!owner) {
			throw new Error("Please sign in.");
		}
		const { results } = await db()
			.prepare(
				"SELECT sequence,entity_id AS taskId,previous_value AS original,next_value AS destination,occurred_at AS occurred FROM planner_events WHERE user_id=? AND kind='task.plan' AND previous_value BETWEEN ? AND ? ORDER BY sequence DESC"
			)
			.bind(owner, `${data}-01`, `${data}-31`)
			.all<import("../diary").Change>();
		return results;
	});

export const readMilestones = createServerFn({ method: "POST" })
	.validator((input: { account: string; revision: number }) => input)
	.handler(async ({ data }) => {
		const owner = await userId();
		if (!owner || owner !== data.account) {
			throw new Error("Sign in again.");
		}
		const { results } = await db()
			.prepare(
				"SELECT sequence,kind,occurred_at AS occurred, CASE WHEN kind='milestone.practiced' THEN next_value ELSE entity_id END AS goalId,next_value AS value FROM planner_events WHERE user_id=? AND kind IN ('goal.created','goal.status','milestone.practiced') ORDER BY sequence DESC"
			)
			.bind(owner)
			.all<import("../memories").EventRow>();
		return results;
	});
