import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
	chaptersFor,
	deleteGoal,
	eventQuery,
	matchesGoal,
	redirectGoal,
} from "./journey";
import type { EventRow, Memory } from "./memories";
import type { Goal, Store } from "./planner";
import { initial, updateDocument, validateSave } from "./planner";

const goal = (id: string): Goal => ({
	id,
	title: id,
	why: "",
	verified: false,
	status: "active",
	milestones: [],
	horizon: "custom",
	deadline: "",
	output: "art",
	youtube: "",
});
const setup = (legacy: Store = initial) => {
	const db = new Database(":memory:");
	for (const name of [
		"0001_init",
		"0003_planner",
		"0004_goal_images",
		"0005_memories",
	]) {
		db.exec(readFileSync(`migrations/${name}.sql`, "utf8"));
	}
	db.run(
		"INSERT INTO users(id,email,password_hash,password_salt) VALUES ('u','u','a','b')"
	);
	db.run("INSERT INTO user_data(user_id,document) VALUES ('u',?)", [
		JSON.stringify(legacy),
	]);
	db.exec(readFileSync("migrations/0006_chapters.sql", "utf8"));
	db.exec(readFileSync("migrations/0007_goal_deletion.sql", "utf8"));
	const save = db.query(updateDocument);
	let version = 0;
	return {
		write: (goals: Goal[]) => {
			save.run(JSON.stringify({ ...legacy, goals }), "u", version);
			version += 1;
		},
		events: () => db.query<EventRow, [string]>(eventQuery).all("u"),
		db,
	};
};
const build = (events: EventRow[]) => chaptersFor(events, [], "UTC").chapters;
const pause = (g: Goal): Goal => ({ ...g, status: "paused" });
const stop = (g: Goal): Goal => ({ ...g, status: "released" });
const achieve = (g: Goal): Goal => ({
	...g,
	status: "achieved",
	verified: true,
});
const a = goal("UK");
const b = goal("Art");
const successor = goal("Australia");
const changed: Goal = { ...a, status: "changed", successorId: successor.id };
test("direction with two active goals is one event visible through both filters", () => {
	const { write, events, db } = setup();
	write([a]);
	write([a, b]);
	write([changed, b, successor]);
	const history = events();
	expect(history).toHaveLength(3);
	expect(history[0]).toMatchObject({
		title: "UK",
		destinationTitle: "Australia",
		activeAfter: 2,
	});
	expect(matchesGoal(history[0], "UK")).toBe(true);
	expect(matchesGoal(history[0], "Australia")).toBe(true);
	expect(build(history)).toHaveLength(1);
	expect(
		db.query(updateDocument).run(JSON.stringify(initial), "u", 2).changes
	).toBe(0);
	db.close();
});
test("only the final pause and first resume change chapters, even after retries", () => {
	const { write, events, db } = setup();
	write([a]);
	write([a, b]);
	write([pause(a), b]);
	write([pause(a), pause(b)]);
	write([a, pause(b)]);
	write([a, b]);
	const history = events();
	const result = build([...history, ...history]);
	expect(result.map((c) => c.title)).toEqual([
		"The Beginning",
		"Taking a Breather",
		"Picking Up Again",
	]);
	expect(result.filter((c) => !c.end)).toHaveLength(1);
	expect(result[1].events).toHaveLength(1);
	db.close();
});
test("direction, edit, first practice, close and restart keep ordered boundaries", () => {
	const { write, events, db } = setup();
	write([a]);
	write([changed, successor]);
	write([
		changed,
		{
			...successor,
			title: "Edited",
			milestones: [
				{
					id: "m",
					title: "sketch",
					steps: [{ id: "s", done: true, text: "try" }],
				},
			],
		},
	]);
	write([changed, achieve(successor)]);
	write([changed, achieve(successor), b]);
	write([changed, achieve(successor), stop(b)]);
	const chapters = build(events());
	expect(chapters.map((c) => c.title)).toEqual([
		"The Beginning",
		"A New Direction",
		"A New Beginning",
	]);
	expect(chapters[1].events.map((e) => e.kind)).toEqual([
		"goal.status",
		"milestone.practiced",
		"goal.status",
	]);
	expect(chapters[2].end).toBeTruthy();
	db.close();
});
test("legacy baseline, new goal during pause and non-final closures", () => {
	const { write, events, db } = setup({ ...initial, goals: [a] });
	expect(build(events())[0].events).toEqual([]);
	write([pause(a)]);
	write([pause(a), b]);
	write([a, b]);
	write([achieve(a), b]);
	expect(build(events()).map((c) => c.title)).toEqual([
		"The Beginning",
		"Taking a Breather",
		"Picking Up Again",
	]);
	db.close();
});
test("direction keeps task dates, reflection origin, milestone progress and video position", () => {
	const source = {
		...a,
		youtube: "video",
		milestones: [
			{
				id: "m",
				title: "start",
				steps: [{ id: "s", text: "work", done: true }],
			},
		],
	};
	const task = {
		id: "t",
		goalId: a.id,
		done: false,
		order: 0,
		title: "Apply",
		reflection: "old",
		plannedDate: "2026-12-01",
		description: "",
		milestoneId: "m",
		sessions: [],
	};
	const store = {
		...initial,
		positions: { UK: 23 },
		goals: [source],
		tasks: [task, { ...task, id: "done", done: true }],
	};
	const plan = {
		id: "new",
		title: "Australia",
		reason: "",
		milestones: ["m"],
		tasks: ["t", "done"],
	};
	const next = redirectGoal(store, a.id, plan);
	expect(next.tasks[0]).toMatchObject({
		plannedDate: task.plannedDate,
		reflectionGoalId: a.id,
		goalId: "new",
	});
	expect(next.tasks[1].goalId).toBe(a.id);
	expect(next.goals[1].milestones).toEqual(source.milestones);
	expect(next.positions.new).toBe(23);
	expect(redirectGoal(next, a.id, plan)).toBe(next);
});
test("backdated notes outside chapters never change boundaries", () => {
	const { write, events, db } = setup();
	write([a]);
	write([stop(a)]);
	write([stop(a), b]);
	const history = events()
		.reverse()
		.map((e, i) => ({ ...e, occurred: `2026-01-0${2 * i + 2}T00:00:00Z` }));
	const note: Memory = {
		category: "A challenge",
		date: "2026-01-01",
		id: "1",
		goalId: "",
		text: "private",
		alt: "",
		need: "",
		createdAt: "2026-02-01T00:00:00Z",
		lookingBack: [],
	};
	const result = chaptersFor(
		history,
		[
			note,
			{ ...note, id: "2", date: "2026-01-05" },
			{ ...note, id: "3", date: "2026-01-03" },
		],
		"UTC"
	);
	expect(result.earlier).toHaveLength(1);
	expect(result.between).toHaveLength(1);
	expect(result.chapters[0].memories).toHaveLength(1);
	expect(result.chapters).toHaveLength(2);
	db.close();
});

test("permanent deletion keeps writing and removes only detached photos and automatic names", () => {
	const { db, write, events } = setup();
	write([a]);
	write([changed, successor]);
	db.exec(
		"INSERT INTO private_images(id,user_id,jpeg) VALUES ('cover','u','x'),('shared','u','y')"
	);
	const store: Store = {
		...initial,
		goals: [
			changed,
			{ ...achieve(successor), coverId: "cover", resultId: "shared" },
		],
		positions: { Australia: 4, UK: 1 },
		reviews: { week: "Review" },
		tasks: [
			{
				id: "t",
				title: "Task",
				description: "",
				done: true,
				order: 1,
				sessions: [],
				reflection: "Keep",
				reflectionGoalId: successor.id,
				goalId: successor.id,
				milestoneId: "m",
			},
		],
		memories: [
			{
				id: "n",
				date: "2026-01-01",
				createdAt: "2026-01-01T00:00:00Z",
				category: "A little win",
				goalId: successor.id,
				photoId: "shared",
				text: "Note",
				need: "",
				alt: "",
				lookingBack: [],
			},
		],
	};
	const save = db.query(updateDocument);
	save.run(JSON.stringify(store), "u", 2);
	const next = deleteGoal(store, successor.id);
	const { document } = validateSave({
		document: JSON.stringify(next),
		accountId: "u",
		version: 3,
	});
	expect(save.run(document, "u", 2).changes).toBe(0);
	expect(db.query("SELECT count(*) FROM private_images").values()).toEqual([
		[2],
	]);
	expect(save.run(document, "u", 3).changes).toBe(1);
	expect(db.query("SELECT id FROM private_images").values()).toEqual([
		["shared"],
	]);
	expect(
		events().some(
			(e) =>
				e.title === successor.title || e.destinationTitle === successor.title
		)
	).toBe(false);
	expect(next.positions).toEqual({ UK: 1 });
	expect(next.reviews).toEqual(store.reviews);
	expect(next.tasks[0]).toMatchObject({
		goalId: "",
		milestoneId: "",
		reflection: "Keep",
	});
	expect(next.tasks[0].reflectionGoalId).toBeUndefined();
	expect(next.memories?.[0]).toMatchObject({
		text: "Note",
		photoId: "shared",
		goalId: "",
	});
	expect(deleteGoal(next, successor.id)).toBe(next);
	db.close();
});

test("deleting the last active goal closes its chapter without erasing other accounts", () => {
	const { db, write, events } = setup();
	write([a]);
	db.exec(
		"INSERT INTO users(id,email,password_hash,password_salt) VALUES ('v','v','x','y'); INSERT INTO planner_events(user_id,version,kind,entity_id,goal_title) VALUES ('v',1,'other','UK','Private')"
	);
	write([]);
	expect(build(events())[0].end).toBeTruthy();
	expect(events().every((e) => e.title === null)).toBe(true);
	expect(
		db.query("SELECT goal_title FROM planner_events WHERE user_id='v'").values()
	).toEqual([["Private"]]);
	db.close();
});

test("long journey keeps every event once across six months of inactivity", () => {
	const { db, write, events } = setup();
	write([a]);
	const [first] = events();
	const rows = Array.from({ length: 5000 }, (_, i) => ({
		...first,
		sequence: i + 2,
		actionId: String(i),
		kind: "milestone.practiced",
		occurred: "2027-07-01T00:00:00Z",
	}));
	const chapters = build([
		{ ...first, occurred: "2027-01-01T00:00:00Z" },
		...rows,
		...rows,
	]);
	expect(chapters).toHaveLength(1);
	expect(chapters[0].events).toHaveLength(5001);
	db.close();
});
