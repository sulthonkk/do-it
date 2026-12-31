import { openOn, summarize } from "./checklist";
import type { Store, Task } from "./planner";

export interface Change {
	destination: string | null;
	occurred: string;
	original: string;
	sequence: number;
	taskId: string;
}
export const writeReflection = (
	task: Task,
	reflection: string,
	today: string
): Task => ({
	...task,
	reflection,
	reflectionGoalId: reflection.trim() ? task.reflectionGoalId : undefined,
	reflectionDate: reflection.trim()
		? (task.reflectionDate ?? today)
		: undefined,
});

export const diaryFor = (
	store: Store,
	filter: string,
	date: string,
	history: Change[]
) => {
	const annotated = store.tasks.filter(
		(t) =>
			t.reflection.trim() &&
			(!filter || filter === (t.reflectionGoalId ?? t.goalId))
	);
	const tasks = store.tasks.filter((t) => !filter || filter === t.goalId);
	const goals = store.goals.filter((g) => !filter || filter === g.id);
	const byId = new Map(tasks.map((t) => [t.id, t]));
	const local = new Intl.DateTimeFormat("sv-SE", { timeZone: store.timeZone });
	const changes = history.flatMap((event) => {
		const task = byId.get(event.taskId);
		if (!task || event.original >= local.format(new Date(event.occurred))) {
			return [];
		}
		return [{ ...event, title: task.title }];
	});
	const markers = new Map<string, Set<string>>();
	const mark = (key: string | undefined, kind: string) => {
		if (!key) {
			return;
		}
		const types = markers.get(key) ?? new Set<string>();
		types.add(kind);
		markers.set(key, types);
	};
	for (const task of tasks) {
		mark(task.plannedDate, "Planned");
		if (task.completedAt && task.done) {
			mark(local.format(new Date(task.completedAt)), "Completed");
		}
	}
	for (const task of annotated) {
		mark(task.reflectionDate, "Notes");
	}
	for (const g of goals) {
		mark(g.deadline, "Deadline");
	}
	for (const event of changes) {
		mark(event.original, "Plan change");
	}
	for (const memory of store.memories ?? []) {
		if (!filter || memory.goalId === filter) {
			mark(memory.date, "Notes");
		}
	}
	return {
		...summarize(tasks, store.timeZone, date),
		markers,
		inbox: openOn(tasks),
		deadlines: goals.filter((g) => g.deadline === date),
		notes: annotated.filter(
			(t) => t.reflection.trim() && t.reflectionDate === date
		),
		changes: changes.filter((e) => e.original === date),
	};
};
