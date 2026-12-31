import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { diaryFor } from "./diary";
import type { Memory } from "./memories";
import { memorySchema, preview, replaceMemory } from "./memories";
import { initial, updateDocument, validateSave } from "./planner";
import { selectPrivatePhoto } from "./server/photo";

const entry: Memory = {
	id: "first",
	goalId: "",
	date: "2026-09-11",
	createdAt: "2026-10-01T00:00:00Z",
	category: "A challenge",
	text: "Private text",
	need: "Private request",
	alt: "Private photo",
	photoId: "photo",
	lookingBack: [{ id: "note", date: "2026-10-02", text: "Private reply" }],
};
test("a challenge has no sensitive preview and moves once across dates", () => {
	expect(preview(entry)).toBe("Private · Open to read");
	const changed = { ...entry, date: "2026-09-12" };
	const memories = replaceMemory([entry], changed);
	expect(memories).toEqual([changed]);
	const diary = diaryFor({ ...initial, memories }, "", changed.date, []);
	expect(diary.markers.has(entry.date)).toBe(false);
	expect(diary.markers.get(changed.date)?.has("Notes")).toBe(true);
	expect(
		diaryFor({ ...initial, memories }, "different", changed.date, []).markers
			.size
	).toBe(0);
});
test("photo-only memories are valid, empty and unowned references are rejected", () => {
	const photo = { ...entry, text: "", need: "" };
	expect(memorySchema.safeParse(photo).success).toBe(true);
	expect(memorySchema.safeParse({ ...photo, photoId: undefined }).success).toBe(
		false
	);
	for (const memories of [[entry, entry], [{ ...entry, goalId: "unknown" }]]) {
		expect(() =>
			validateSave({
				accountId: "owner",
				version: 0,
				document: JSON.stringify({ ...initial, memories }),
			})
		).toThrow();
	}
});
test("D1 denies another owner, preserves shared photos, and cleans up only on successful deletion", () => {
	const db = new Database(":memory:");
	for (const file of [
		"0001_init",
		"0003_planner",
		"0004_goal_images",
		"0005_memories",
	]) {
		db.exec(readFileSync(`migrations/${file}.sql`, "utf8"));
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
		"INSERT INTO private_images(id,user_id,jpeg) VALUES ('photo','owner','pixels')"
	);
	const save = db.query(updateDocument);
	const read = () => db.query(selectPrivatePhoto).get("owner", "photo");
	const document = (memories: Memory[]) =>
		JSON.stringify({ ...initial, memories });
	expect(() => save.run(document([entry]), "guest", 0)).toThrow();
	save.run(document([entry, { ...entry, id: "other" }]), "owner", 0);
	save.run(document([entry]), "owner", 1);
	expect(read()).toBeTruthy();
	expect(save.run(document([]), "owner", 1).changes).toBe(0);
	expect(read()).toBeTruthy();
	save.run(document([]), "owner", 2);
	expect(read()).toBeNull();
	expect(
		db.query("SELECT document FROM user_data WHERE user_id='owner'").get()
	).toEqual({ document: document([]) });
	db.close();
});
