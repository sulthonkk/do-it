import { expect, test } from "bun:test";
import { reschedule, toggleDone } from "./checklist";
import { diaryFor, writeReflection } from "./diary";
import type { Task } from "./planner";
import { initial } from "./planner";

const friday = "2026-09-11";
const saturday = "2026-09-12";
const sunday = "2026-09-13";
const task: Task = {
	id: "art",
	title: "Paint",
	goalId: "g",
	milestoneId: "",
	description: "",
	sessions: [],
	plannedDate: friday,
	done: false,
	reflection: "",
	order: 0,
};
const base = { ...initial, timeZone: "Asia/Jakarta" };
test("Friday plan, Saturday completion and Sunday reflection stay independent", () => {
	const finished = toggleDone(task, new Date("2026-09-11T18:00:00Z"));
	const note = writeReflection(finished, "Mist", sunday);
	const store = { ...base, tasks: [note] };
	expect(diaryFor(store, "", friday, []).planned).toEqual([note]);
	expect(diaryFor(store, "", friday, []).completed).toEqual([]);
	const actual = diaryFor(store, "", saturday, []);
	expect(actual.completed).toEqual([note]);
	expect(actual.planned).toHaveLength(0);
	expect(actual.notes).toHaveLength(0);
	expect(diaryFor(store, "g", sunday, []).notes).toEqual([note]);
	expect(writeReflection(note, "Updated", "2026-09-14").reflectionDate).toBe(
		sunday
	);
	expect(writeReflection(note, "", sunday).reflectionDate).toBeUndefined();
	expect(
		diaryFor({ ...base, tasks: [toggleDone(note)] }, "", saturday, []).completed
	).toHaveLength(0);
});
test("history only marks changes from past dates, without inventing legacy activity", () => {
	const event = {
		original: friday,
		taskId: "art",
		destination: null,
		sequence: 1,
		occurred: "2026-09-11T18:00:00Z",
	};
	const store = {
		...base,
		tasks: reschedule(
			[
				{
					...task,
					reflection: "Undated",
					sessions: [{ id: "s", date: friday, start: "10:00", end: "11:00" }],
				},
			],
			[task.id]
		),
	};
	const diary = diaryFor(store, "", friday, [
		event,
		{ ...event, sequence: 2, occurred: "2026-09-11T02:00:00Z" },
	]);
	expect(diary.changes).toHaveLength(1);
	expect(diary.inbox).toHaveLength(1);
	expect(diary.planned).toHaveLength(0);
	expect(diary.notes).toHaveLength(0);
	expect(diaryFor(store, "other", friday, [event]).markers.size).toBe(0);
});
