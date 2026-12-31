import type { EventRow, Memory } from "./memories";
import type { Goal, Store } from "./planner";
import { day } from "./planner";

export const deleteGoal = (store: Store, id: string): Store => {
	if (!store.goals.some((g) => g.id === id)) {
		return store;
	}
	const positions = { ...store.positions };
	delete positions[id];
	return {
		...store,
		positions,
		goals: store.goals
			.filter((g) => g.id !== id)
			.map((g) =>
				g.successorId === id
					? { ...g, status: "released", successorId: undefined }
					: g
			),
		tasks: store.tasks.map((t) => ({
			...t,
			goalId: t.goalId === id ? "" : t.goalId,
			milestoneId: t.goalId === id ? "" : t.milestoneId,
			reflectionGoalId:
				t.reflectionGoalId === id ? undefined : t.reflectionGoalId,
		})),
		memories: store.memories?.map((m) =>
			m.goalId === id ? { ...m, goalId: "" } : m
		),
	};
};

export const eventQuery = `SELECT sequence,event_id AS actionId,kind,occurred_at AS occurred,
 CASE WHEN kind='milestone.practiced' THEN next_value ELSE entity_id END AS goalId,
 next_value AS value, previous_value AS previous, active_after AS activeAfter, goal_title AS title,
 destination_id AS destination,destination_title AS destinationTitle
 FROM planner_events e WHERE user_id=? AND kind IN ('goal.created','goal.status','milestone.practiced','journey.start')
 AND NOT EXISTS (SELECT 1 FROM planner_events d WHERE d.user_id=e.user_id AND d.version=e.version AND d.destination_id=e.entity_id AND e.kind='goal.created')
 ORDER BY sequence DESC`;

interface Chapter {
	end?: string;
	events: EventRow[];
	id: string;
	memories: Memory[];
	pause: boolean;
	start: string;
	title: string;
}
export const transition = (
	event: EventRow,
	before: number,
	after: number,
	current: Chapter | undefined,
	started: boolean
) => {
	if (event.kind === "journey.start") {
		return "The Beginning";
	}
	if (event.kind === "milestone.practiced") {
		return "";
	}
	if (event.value === "changed" && before === 1 && after === 1) {
		return "A New Direction";
	}
	if (event.value === "active" && after > 0) {
		if (current?.pause) {
			return "Picking Up Again";
		}
		if (!current) {
			return started ? "A New Beginning" : "The Beginning";
		}
	}
	if (before > 0 && after === 0) {
		if (event.value === "paused") {
			return "Taking a Breather";
		}
		return "close";
	}
	return "";
};

export const chaptersFor = (
	events: EventRow[],
	memories: Memory[],
	zone: string
) => {
	const chapters: Chapter[] = [];
	const seen = new Set<string>();
	let current: Chapter | undefined;
	let count = 0;
	const outside: EventRow[] = [];
	for (const event of [...events].sort((a, b) => a.sequence - b.sequence)) {
		if (seen.has(event.actionId)) {
			continue;
		}
		seen.add(event.actionId);
		const added = Number(event.value === "active" || event.value === "changed");
		const removed = Number(event.previous === "active");
		const after = event.activeAfter ?? Math.max(0, count + added - removed);
		const before =
			event.kind === "journey.start" ? 0 : Math.max(0, after - added + removed);
		count = after;
		const change = transition(
			event,
			before,
			after,
			current,
			chapters.length > 0
		);
		if (change === "close") {
			current?.events.push(event);
		}
		if (change && current) {
			current.end = event.occurred;
			current = undefined;
		}
		if (change && change !== "close") {
			current = {
				id: event.actionId,
				title: change,
				start: event.occurred,
				pause: change === "Taking a Breather",
				events: [],
				memories: [],
			};
			chapters.push(current);
		}
		if (change !== "close" && event.kind !== "journey.start") {
			(current?.events ?? outside).push(event);
		}
	}
	return placeEntries(chapters, memories, zone, outside);
};
const placeEntries = (
	chapters: Chapter[],
	memories: Memory[],
	zone: string,
	outside: EventRow[]
) => {
	const earlier: Memory[] = [];
	const between: Memory[] = [];
	const ranges = chapters.map((ch) => ({
		ch,
		start: day(new Date(ch.start), zone),
		end: ch.end ? day(new Date(ch.end), zone) : "9999-12-31",
	}));
	const earliest = ranges[0]?.start;
	ranges.reverse();
	for (const m of memories) {
		const range = ranges.find(
			(r) =>
				r.start <= m.date &&
				m.date <= r.end &&
				(day(new Date(m.createdAt), zone) !== m.date ||
					(r.ch.start <= m.createdAt && (!r.ch.end || m.createdAt < r.ch.end)))
		);
		if (range) {
			range.ch.memories.push(m);
		} else if (!earliest || m.date < earliest) {
			earlier.push(m);
		} else {
			between.push(m);
		}
	}
	return { chapters, earlier, between, outside };
};
export const matchesGoal = (event: EventRow, filter: string) =>
	!filter || event.goalId === filter || event.destination === filter;

export interface Direction {
	id: string;
	milestones: string[];
	reason: string;
	tasks: string[];
	title: string;
}
export const redirectGoal = (
	store: Store,
	id: string,
	plan: Direction
): Store => {
	const source = store.goals.find((g) => g.id === id);
	if (
		source?.status !== "active" ||
		source.successorId ||
		!plan.title.trim() ||
		store.goals.some((g) => g.id === plan.id)
	) {
		return store;
	}
	const successor: Goal = {
		...source,
		id: plan.id,
		title: plan.title.trim(),
		output: "",
		deadline: "",
		why: "",
		reason: plan.reason.trim(),
		coverId: undefined,
		coverAlt: undefined,
		milestones: source.milestones.filter((m) => plan.milestones.includes(m.id)),
	};
	const goals = store.goals.map(
		(g): Goal =>
			g.id === id ? { ...g, status: "changed", successorId: plan.id } : g
	);
	const tasks = store.tasks.map((t) => {
		if (t.goalId !== id || t.done || !plan.tasks.includes(t.id)) {
			return t;
		}
		const reflectionGoalId = t.reflection
			? (t.reflectionGoalId ?? id)
			: undefined;
		return {
			...t,
			goalId: plan.id,
			reflectionGoalId,
			milestoneId: plan.milestones.includes(t.milestoneId) ? t.milestoneId : "",
		};
	});
	const positions = { ...store.positions };
	if (source.youtube && positions[id] !== undefined) {
		positions[plan.id] = positions[id];
	}
	return { ...store, tasks, positions, goals: [...goals, successor] };
};
