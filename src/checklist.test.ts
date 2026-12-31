import { expect, test } from "bun:test";
import {
	monday,
	offsetDay,
	openOn,
	reorder,
	reschedule,
	summarize,
	toggleDone,
} from "./checklist";
import type { Task } from "./planner";
import { initial, migrate } from "./planner";

const task: Task = {
	id: "read",
	title: "Read 10 pages",
	plannedDate: "2026-12-27",
	order: 0,
	description: "",
	reflection: "",
	sessions: [],
	goalId: "",
	milestoneId: "",
	done: false,
};
const now = new Date("2026-12-27T18:00:00Z");
test("title-only task survives reload and reopening retains notes", () => {
	const done = toggleDone(task, now);
	const saved = migrate(
		JSON.parse(JSON.stringify({ ...initial, tasks: [done] }))
	);
	expect(saved.tasks[0]).toEqual({
		...task,
		done: true,
		completedAt: now.toISOString(),
	});
	const reopened = toggleDone({ ...done, reflection: "Page 10" });
	expect(reopened.completedAt).toBeUndefined();
	expect(reopened).toMatchObject({ ...task, reflection: "Page 10" });
});
test("planned progress and actual completion fall in separate local weeks", () => {
	const done = toggleDone(task, now);
	const zone = "Asia/Jakarta";
	const start = monday("2027-01-03");
	expect(start).toBe("2026-12-28");
	const previous = summarize([done], zone, "2026-12-27");
	expect(previous.finished).toBe(1);
	expect(previous.completed).toHaveLength(0);
	const week = summarize(
		[done, { ...task, id: "legacy", done: true }],
		zone,
		start,
		offsetDay(start, 6)
	);
	expect(week.planned).toHaveLength(0);
	expect(week.completed).toEqual([done]);
	expect(summarize([done], zone, start).completed).toEqual([done]);
	expect(summarize([done], "UTC", start).completed).toHaveLength(0);
});

test("Plan later moves only selected open tasks once", () => {
	const other = { ...task, id: "other", order: 1 };
	const done = toggleDone({ ...task, id: "done" });
	const moved = reschedule(
		[task, other, done],
		[task.id, other.id, task.id, done.id]
	);
	expect(openOn(moved).map((item) => item.id)).toEqual([task.id, other.id]);
	expect(reschedule(moved, [task.id])).toEqual(moved);
	expect(moved[2]).toEqual(done);
	const sorted = reorder(moved, moved[1], -1);
	expect(openOn(sorted)[0].id).toBe(other.id);
	expect(openOn(reschedule(sorted, [other.id], "2027-01-01"))).toHaveLength(1);
});
test("New Year completion leaves today's target unchanged across time zones", () => {
	const yesterday = { ...task, plannedDate: "2026-12-31" };
	const done = toggleDone(yesterday, new Date("2026-12-31T18:30:00Z"));
	const today = offsetDay(yesterday.plannedDate, 1);
	const daily = summarize([done], "Asia/Jakarta", today);
	expect(daily.planned).toHaveLength(0);
	expect(daily.completed).toEqual([done]);
	expect(summarize([done], "America/New_York", today).completed).toHaveLength(
		0
	);
	expect(toggleDone(done).plannedDate).toBe(yesterday.plannedDate);
	expect(offsetDay("2028-03-01", -1)).toBe("2028-02-29");
});
