import type { Task } from "./planner";

export const offsetDay = (date: string, days: number) => {
	const value = new Date(date);
	value.setUTCDate(value.getUTCDate() + days);
	return value.toISOString().slice(0, 10);
};
export const monday = (date: string) =>
	offsetDay(date, -((new Date(date).getUTCDay() + 6) % 7));

export const toggleDone = (task: Task, now = new Date()): Task => ({
	...task,
	done: !task.done,
	completedAt: task.done ? undefined : now.toISOString(),
});

export const summarize = (
	tasks: Task[],
	timeZone: string,
	start: string,
	end = start
) => {
	const formatter = new Intl.DateTimeFormat("sv-SE", { timeZone });
	const inRange = (date: string) => date >= start && date <= end;
	const planned = tasks
		.filter((t) => t.plannedDate && inRange(t.plannedDate))
		.sort((a, b) => a.order - b.order);
	const completed = tasks.filter(
		(t) =>
			t.done &&
			t.completedAt &&
			inRange(formatter.format(new Date(t.completedAt)))
	);
	return { planned, completed, finished: planned.filter((t) => t.done).length };
};

export const openOn = (tasks: Task[], date?: string) =>
	tasks
		.filter((t) => !t.done && t.plannedDate === date)
		.sort((a, b) => a.order - b.order);
export const reschedule = (
	tasks: Task[],
	ids: string[],
	plannedDate?: string
) => {
	const moving = new Set(ids);
	let order = tasks.reduce((max, item) => Math.max(max, item.order), -1);
	return tasks.map((item) => {
		if (item.done || !moving.has(item.id) || item.plannedDate === plannedDate) {
			return item;
		}
		order += 1;
		return { ...item, plannedDate, order };
	});
};
export const reorder = (tasks: Task[], item: Task, direction: number) => {
	const ordered = openOn(tasks, item.plannedDate);
	const index = ordered.findIndex((t) => t.id === item.id);
	const target = index + direction;
	if (index < 0 || !ordered[target]) {
		return tasks;
	}
	[ordered[index], ordered[target]] = [ordered[target], ordered[index]];
	const ranks = new Map(ordered.map((t, i) => [t.id, i]));
	return tasks.map((t) => ({ ...t, order: ranks.get(t.id) ?? t.order }));
};
