import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { initial, migrate, updateDocument, validateSave } from "./planner";

const empty = { tasks: [], goals: [], positions: {}, reviews: {} };
const task = {
	id: "a",
	title: "Practice",
	description: "",
	reflection: "notes",
	goalId: "g",
	milestoneId: "m",
	done: false,
	sessions: ["2026-01-04", "2026-01-01", "2026-01-02"].map((date) => ({
		date,
		id: date,
		start: "09:00",
		end: "10:00",
	})),
};
const legacy = {
	tasks: [
		task,
		{ ...task, id: "b", done: true },
		{ ...task, id: "c", sessions: [] },
	],
	positions: { g: 42 },
	reviews: { week: "review" },
	goals: [
		{
			id: "g",
			title: "Learn",
			horizon: "year",
			deadline: "",
			output: "",
			verified: true,
			youtube: "",
			milestones: [
				{
					id: "m",
					title: "Start",
					steps: [{ id: "s", text: "Read", done: true }],
				},
			],
		},
	],
};
const migrated = migrate(
	legacy,
	"Asia/Jakarta",
	new Date("2026-01-01T18:00:00Z")
);
test("empty document and stable account-local migration", () => {
	expect(migrate(empty, "UTC")).toEqual(initial);
	expect(migrated).toMatchObject(legacy);
	expect(migrated.tasks.map((t) => t.plannedDate)).toEqual([
		"2026-01-02",
		undefined,
		undefined,
	]);
	expect(migrated.tasks[1]?.completedAt).toBeUndefined();
	expect(migrated.goals[0]?.status).toBe("achieved");
	expect(migrate(JSON.parse(JSON.stringify(migrated)), "UTC")).toEqual(
		migrated
	);
});
test("reject stale clients, duplicate IDs, malformed dates and future schemas", () => {
	for (const document of [
		legacy,
		{ ...migrated, tasks: [...migrated.tasks, ...migrated.tasks] },
		{
			...migrated,
			tasks: [{ ...migrated.tasks[0], plannedDate: "2026-02-30" }],
		},
		{ ...initial, schemaVersion: 2 },
	]) {
		expect(() =>
			validateSave({
				document: JSON.stringify(document),
				accountId: "u",
				version: 0,
			})
		).toThrow();
	}
	expect(() => migrate({ ...initial, schemaVersion: 2 })).toThrow();
});
test("two tabs, history rollback and restoring original bytes", () => {
	const db = new Database(":memory:");
	for (const file of ["0001_init", "0003_planner"]) {
		db.exec(readFileSync(`migrations/${file}.sql`, "utf8"));
	}
	db.exec(
		"INSERT INTO users(id,email,password_hash,password_salt) VALUES ('u','a','x','y')"
	);
	const original = JSON.stringify(legacy);
	db.run("INSERT INTO user_data(user_id,document) VALUES ('u',?)", [original]);
	const save = db.query(updateDocument);
	const read = () => db.query("SELECT document,version FROM user_data").get();
	save.run(JSON.stringify(migrated), "u", 0);
	const changed = JSON.stringify({
		...migrated,
		goals: [{ ...migrated.goals[0], verified: false, status: "active" }],
		tasks: migrated.tasks.map((t) => ({ ...t, plannedDate: "2026-02-02" })),
	});
	expect(save.run(changed, "u", 1).changes).toBe(1);
	expect(save.run(JSON.stringify(initial), "u", 1).changes).toBe(0);
	expect(
		db.query("SELECT kind FROM planner_events ORDER BY sequence").values()
	).toEqual([["goal.status"], ["task.plan"], ["task.plan"], ["task.plan"]]);
	db.exec(
		"CREATE TRIGGER fail BEFORE INSERT ON planner_events BEGIN SELECT RAISE(ABORT,'disk full'); END;"
	);
	expect(() => save.run(JSON.stringify(migrated), "u", 2)).toThrow();
	expect(read()).toEqual({ document: changed, version: 2 });
	db.exec(
		"UPDATE user_data SET document=(SELECT document FROM planner_backups WHERE user_id='u'),version=version+1 WHERE user_id='u'"
	);
	expect(read()).toEqual({ document: original, version: 3 });
	db.close();
});

test("upgrade and recover a legacy account in isolation without reverting newer writes", () => {
	const db = new Database(":memory:");
	const [first, ...rest] = readdirSync("migrations")
		.filter((name) => name.endsWith(".sql"))
		.sort();
	const apply = (name: string) =>
		db.exec(readFileSync(`migrations/${name}`, "utf8"));
	apply(first);
	db.exec(
		"INSERT INTO users(id,email,password_hash,password_salt) VALUES ('u','a','x','y')"
	);
	const original = JSON.stringify(legacy);
	db.run("INSERT INTO user_data(user_id,document) VALUES ('u',?)", [original]);
	for (const file of rest) {
		apply(file);
	}
	const save = db.query(updateDocument);
	expect(save.run(JSON.stringify(migrated), "u", 0).changes).toBe(1);
	const newer = JSON.stringify({
		...migrated,
		reviews: { week: "new writing" },
	});
	expect(save.run(newer, "u", 1).changes).toBe(1);
	const restored = new Database(":memory:");
	restored.exec("CREATE TABLE recovery (document TEXT NOT NULL)");
	const backup = db
		.query<{ document: string }, []>(
			"SELECT document FROM planner_backups WHERE user_id='u'"
		)
		.get();
	if (!backup) {
		throw new Error("Missing migration backup");
	}
	restored.run("INSERT INTO recovery VALUES (?)", [backup.document]);
	expect(restored.query("SELECT document FROM recovery").values()).toEqual([
		[original],
	]);
	expect(save.run(backup.document, "u", 0).changes).toBe(0);
	expect(db.query("SELECT document FROM user_data").values()).toEqual([
		[newer],
	]);
	restored.close();
	db.close();
});
