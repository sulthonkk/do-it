import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { decode, encode } from "jpeg-js";
import { initial, updateDocument } from "../planner";
import { sanitizePhoto, selectPrivatePhoto } from "./photo";

test("only JPEG pixels survive storage", () => {
	const bytes = encode({
		width: 1,
		height: 1,
		data: Buffer.from([32, 128, 64, 255]),
		comments: ["location"],
	}).data;
	const clean = sanitizePhoto(bytes.toString("base64"));
	expect(decode(Buffer.from(clean, "base64")).comments ?? []).toHaveLength(0);
	expect(() => sanitizePhoto("invalid")).toThrow();
	expect(() => sanitizePhoto("x".repeat(1_200_001))).toThrow();
});

test("account isolation and first practice events are atomic", () => {
	const db = new Database(":memory:");
	for (const migration of ["0001_init", "0003_planner", "0004_goal_images"]) {
		db.exec(readFileSync(`migrations/${migration}.sql`, "utf8"));
	}
	for (const id of ["owner", "guest"]) {
		db.run(
			"INSERT INTO users(id,email,password_hash,password_salt) VALUES (?,?,'a','b')",
			[id, id]
		);
		db.run("INSERT INTO user_data(user_id,document) VALUES (?,?)", [
			id,
			JSON.stringify(initial),
		]);
	}
	db.exec(
		"INSERT INTO private_images VALUES ('img','owner','photo',CURRENT_TIMESTAMP)"
	);
	expect(db.query(selectPrivatePhoto).get("owner", "img")).toEqual({
		jpeg: "photo",
	});
	expect(db.query(selectPrivatePhoto).get("guest", "img")).toBeNull();
	const save = db.query(updateDocument);
	const document = (done: boolean) =>
		JSON.stringify({
			...initial,
			goals: [
				{
					id: "g",
					coverId: "img",
					status: "active",
					milestones: [{ id: "m", steps: [{ id: "s", done }] }],
				},
			],
		});
	expect(() => save.run(document(true), "guest", 0)).toThrow();
	for (const version of [0, 1, 2, 3]) {
		save.run(document(version % 2 === 1), "owner", version);
	}
	expect(
		db.query("SELECT kind FROM planner_events ORDER BY sequence").values()
	).toEqual([["goal.created"], ["milestone.practiced"]]);
	db.close();
});
