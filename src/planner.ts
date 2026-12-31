import { z } from "zod";
import { memorySchema } from "./memories";

export const day = (date = new Date(), timeZone?: string) =>
	new Intl.DateTimeFormat("sv-SE", { timeZone }).format(date);
const id = z.string().min(1);
const text = z.string();
const localDate = z.iso.date();
const unique = (items: { id: string }[]) =>
	new Set(items.map((item) => item.id)).size === items.length;
const step = z.strictObject({ id, text, done: z.boolean() });
const milestone = z.strictObject({
	id,
	title: text,
	steps: z.array(step).refine(unique),
});
const session = z.strictObject({ id, date: localDate, start: text, end: text });
const oldGoal = z.strictObject({
	id,
	title: text,
	deadline: z.union([localDate, z.literal("")]),
	horizon: text,
	output: text,
	youtube: text,
	verified: z.boolean(),
	milestones: z.array(milestone).refine(unique),
});
const oldTask = z.strictObject({
	id,
	title: text,
	description: text,
	reflection: text,
	goalId: text,
	milestoneId: text,
	done: z.boolean(),
	sessions: z.array(session).refine(unique),
});
const legacy = z.strictObject({
	goals: z.array(oldGoal),
	tasks: z.array(oldTask),
	reviews: z.record(id, text),
	positions: z.record(id, z.number().nonnegative()),
});
const goal = oldGoal
	.extend({
		status: z.enum(["active", "paused", "achieved", "changed", "released"]),
		why: text,
		coverId: id.optional(),
		coverAlt: text.optional(),
		successorId: id.optional(),
		reason: text.optional(),
		resultId: id.optional(),
	})
	.refine((g) => g.verified === (g.status === "achieved"));
const task = oldTask
	.extend({
		plannedDate: localDate.optional(),
		reflectionDate: localDate.optional(),
		reflectionGoalId: id.optional(),
		completedAt: z.iso.datetime().optional(),
		order: z.number().int().nonnegative(),
	})
	.refine((t) => t.done || !t.completedAt);
const zone = id.refine((value) => {
	try {
		Intl.DateTimeFormat("en", { timeZone: value });
		return true;
	} catch {
		return false;
	}
});
export const schema = legacy.extend({
	schemaVersion: z.literal(1),
	memories: z.array(memorySchema).refine(unique).optional(),
	chapterStyles: z
		.record(
			id,
			z.strictObject({
				title: text.max(120),
				cover: z.enum(["auto", "valley", "lesson", "finished", "studies"]),
			})
		)
		.optional(),
	boardCollapsed: z.boolean().optional(),
	timeZone: zone,
	goals: z.array(goal).refine(unique),
	tasks: z.array(task).refine(unique),
});
export type Store = z.infer<typeof schema>;
export type Task = z.infer<typeof task>;
export type Goal = z.infer<typeof goal>;
export type Milestone = z.infer<typeof milestone>;
export type Session = z.infer<typeof session>;
export const initial: Store = {
	schemaVersion: 1,
	timeZone: "UTC",
	tasks: [],
	goals: [],
	positions: {},
	reviews: {},
};
export const migrate = (
	input: unknown,
	timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
	now = new Date()
): Store => {
	if (input && typeof input === "object" && "schemaVersion" in input) {
		return schema.parse(input);
	}
	const data = legacy.parse(input);
	const today = day(now, timeZone);
	return schema.parse({
		...data,
		schemaVersion: 1,
		timeZone,
		goals: data.goals.map((g) => ({
			...g,
			status: g.verified ? "achieved" : "active",
			why: "",
		})),
		tasks: data.tasks.map((t, order) => {
			const plannedDate = t.done
				? undefined
				: t.sessions
						.map((s) => s.date)
						.filter((d) => d >= today)
						.sort()[0];
			return plannedDate ? { ...t, order, plannedDate } : { ...t, order };
		}),
	});
};
export const validateSave = (input: {
	document: string;
	version: number;
	accountId: string;
}) => {
	const data = z
		.strictObject({
			document: text.max(1_000_000),
			version: z.number().int().nonnegative(),
			accountId: id,
		})
		.parse(input);
	const document = schema.parse(JSON.parse(data.document));
	const ids = new Set(document.goals.map((g) => g.id));
	const targets = new Set<string>();
	for (const item of document.goals) {
		if (item.resultId && !item.verified) {
			throw new Error("Verify your output before adding a photo.");
		}
		if (item.status === "changed") {
			const next = item.successorId;
			if (!next || next === item.id || !ids.has(next) || targets.has(next)) {
				throw new Error("Invalid direction change.");
			}
			targets.add(next);
		} else if (item.successorId) {
			throw new Error("Unexpected successor.");
		}
	}
	if (document.memories?.some((m) => m.goalId && !ids.has(m.goalId))) {
		throw new Error("Unknown goal.");
	}
	return data;
};
export const updateDocument =
	"UPDATE user_data SET document = ?, version = version + 1, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND version = ? AND EXISTS (SELECT 1 FROM sqlite_master WHERE type = 'trigger' AND name = 'planner_history_write')";
