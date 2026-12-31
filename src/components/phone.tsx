import {
	CalendarDays,
	ChevronLeft,
	ChevronRight,
	House,
	Plus,
	Route,
} from "lucide-react";
import type { ComponentProps } from "react";
import { monday, offsetDay, summarize } from "../checklist";
import type { Store } from "../planner";
import { TaskList } from "./checklist";

export type Page = "today" | "calendar" | "review" | "goals";
export const tabs = [
	["today", "Home", House],
	["calendar", "Calendar", CalendarDays],
	["review", "Journey", Route],
] as const;
export const PhoneNav = ({
	view,
	navigate,
	add,
}: {
	view: Page;
	navigate: (v: Page) => void;
	add: () => void;
}) => (
	<nav aria-label="Planner" className="phone-nav">
		{tabs.map(([key, label, Icon]) => (
			<button
				aria-current={view === key ? "page" : undefined}
				key={key}
				onClick={() => navigate(key)}
				type="button"
			>
				<Icon />
				{label}
			</button>
		))}
		<button aria-label="Add task" onClick={add} type="button">
			<Plus />
		</button>
	</nav>
);

const format = (value: string, options: Intl.DateTimeFormatOptions) =>
	new Date(value).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
export const Month = ({
	date,
	today,
	select,
	store,
	open,
	complete,
}: {
	date: string;
	today: string;
	select: (day: string) => void;
	store: Store;
} & Pick<ComponentProps<typeof TaskList>, "open" | "complete">) => {
	const first = `${date.slice(0, 7)}-01`;
	const start = monday(first);
	const period = first.slice(0, 7);
	const next = offsetDay(first, 32).slice(0, 7);
	const days = Array.from({ length: 42 }, (_, i) => offsetDay(start, i)).filter(
		(d) => d.slice(0, 7) < next
	);
	const daily = summarize(store.tasks, store.timeZone, date);
	const notes = [...new Set([...daily.planned, ...daily.completed])].filter(
		(t) => t.reflection
	);
	const planned = new Set(store.tasks.map((t) => t.plannedDate));
	return (
		<>
			<h1>Calendar</h1>
			<div className="board-head">
				<h2>{format(first, { month: "long", year: "numeric" })}</h2>
				<button onClick={() => select(today)} type="button">
					Today
				</button>
				<button
					aria-label="Previous month"
					onClick={() => select(offsetDay(first, -1))}
					type="button"
				>
					<ChevronLeft />
				</button>
				<button
					aria-label="Next month"
					onClick={() => select(`${next}-01`)}
					type="button"
				>
					<ChevronRight />
				</button>
			</div>
			<div className="month">
				{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
					<small key={d}>{d}</small>
				))}
				{days.map((d) =>
					d.startsWith(period) ? (
						<button
							aria-current={d === today ? "date" : undefined}
							aria-label={format(d, { dateStyle: "full" })}
							aria-pressed={date === d}
							data-plan={planned.has(d)}
							key={d}
							onClick={() => select(d)}
							type="button"
						>
							{Number(d.slice(-2))}
						</button>
					) : (
						<span key={d} />
					)
				)}
			</div>
			<h2>
				{format(date, { weekday: "long", month: "short", day: "numeric" })}
			</h2>
			<TaskList
				complete={complete}
				completed={daily.completed}
				goals={store.goals}
				open={open}
				tasks={daily.planned}
			/>
			{notes.map((t) => (
				<button
					className="memory"
					key={t.id}
					onClick={() => open(t.id)}
					type="button"
				>
					<strong>{t.title}</strong>
					{t.reflection}
				</button>
			))}
		</>
	);
};
