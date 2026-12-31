import { useEffect, useState } from "react";
import { monday, offsetDay, openOn, summarize } from "../checklist";
import type { Store, Task } from "../planner";
import { day } from "../planner";
import { TaskList } from "./checklist";

export const useToday = (zone: string) => {
	const [now, setNow] = useState(() => new Date());
	useEffect(() => {
		const refresh = () => setNow(new Date());
		const timer = window.setInterval(refresh, 15_000);
		window.addEventListener("focus", refresh);
		document.addEventListener("visibilitychange", refresh);
		return () => {
			window.clearInterval(timer);
			window.removeEventListener("focus", refresh);
			document.removeEventListener("visibilitychange", refresh);
		};
	}, []);
	return day(now, zone);
};

type Move = (ids: string[], date?: string) => void;
interface AgendaProps {
	complete: (task: Task) => void;
	move: Move;
	open: (id: string) => void;
	select: (value: string) => void;
	selected: string;
	sort: (task: Task, direction: number) => void;
	store: Store;
	today: string;
}
export const PlanActions = ({
	today,
	apply,
	later,
}: {
	today: string;
	apply: (value?: string) => void;
	later: string;
}) => (
	<div className="plan-actions">
		<button onClick={() => apply(today)} type="button">
			Move to today
		</button>
		<label>
			Pick a date{" "}
			<input
				onChange={(e) => {
					if (e.target.value) {
						apply(e.target.value);
					}
				}}
				type="date"
			/>
		</label>
		<button onClick={() => apply()} type="button">
			{later}
		</button>
	</div>
);

const Backlog = ({
	title,
	tasks,
	agenda,
}: {
	title: string;
	tasks: Task[];
	agenda: AgendaProps;
}) => {
	const [selection, setSelection] = useState<string[]>([]);
	const ids = tasks.filter((t) => selection.includes(t.id)).map((t) => t.id);
	if (!tasks.length) {
		return null;
	}
	return (
		<details className="completed" open={title === "From yesterday"}>
			<summary>
				{title} ({tasks.length})
			</summary>
			<TaskList
				complete={agenda.complete}
				controls={(item) => (
					<button
						aria-label={`Select ${item.title}`}
						aria-pressed={ids.includes(item.id)}
						className="pick-task"
						onClick={() =>
							setSelection(
								ids.includes(item.id)
									? ids.filter((id) => id !== item.id)
									: [...ids, item.id]
							)
						}
						type="button"
					>
						{ids.includes(item.id) ? "Selected" : "Select"}
					</button>
				)}
				goals={agenda.store.goals}
				open={agenda.open}
				tasks={tasks}
			/>
			{ids.length > 0 ? (
				<PlanActions
					apply={(date) => {
						agenda.move(ids, date);
						setSelection([]);
					}}
					later="Plan later"
					today={agenda.today}
				/>
			) : null}
		</details>
	);
};
const label = (date: string, format: Intl.DateTimeFormatOptions) =>
	new Date(date).toLocaleDateString("en-US", { ...format, timeZone: "UTC" });
export const orderControls =
	(sort: AgendaProps["sort"]) => (item: Task, index: number, total: number) =>
		total > 1 ? (
			<div className="sort-task">
				<button
					aria-label={`Move ${item.title} up`}
					disabled={index === 0}
					onClick={() => sort(item, -1)}
					type="button"
				>
					↑
				</button>
				<button
					aria-label={`Move ${item.title} down`}
					disabled={index === total - 1}
					onClick={() => sort(item, 1)}
					type="button"
				>
					↓
				</button>
			</div>
		) : null;
export const Agenda = (props: AgendaProps) => {
	const { store, today, selected, select, sort, open, complete } = props;
	const { tasks, goals, timeZone } = store;
	const inbox = openOn(tasks);
	const start = monday(selected || today);
	const yesterday = offsetDay(today, -1);
	const daily = summarize(tasks, timeZone, selected);
	const progress = selected
		? `${daily.finished} of ${daily.planned.length} planned tasks done`
		: `${inbox.length} open`;
	return (
		<>
			<div className="agenda-tools">
				<h2>{selected === today ? "Today" : selected || "Inbox"}</h2>
				<button
					hidden={selected === today}
					onClick={() => select(today)}
					type="button"
				>
					Today
				</button>
				<input
					aria-label="Choose agenda date"
					onChange={(e) => select(e.target.value || today)}
					type="date"
					value={selected}
				/>
				<button
					aria-pressed={!selected}
					onClick={() => select("")}
					type="button"
				>
					Inbox ({inbox.length})
				</button>
			</div>
			<div className="week-strip">
				{Array.from({ length: 7 }, (_, i) => {
					const date = offsetDay(start, i);
					return (
						<button
							aria-current={today === date ? "date" : undefined}
							aria-label={label(date, { dateStyle: "full" })}
							aria-pressed={selected === date}
							key={date}
							onClick={() => select(date)}
							type="button"
						>
							{label(date, { weekday: "short" })}
							<strong>{Number(date.slice(-2))}</strong>
						</button>
					);
				})}
			</div>
			<progress
				aria-label={progress}
				max={daily.planned.length || 1}
				value={daily.finished}
			/>
			<div className="section-title agenda-progress">
				<h2>{selected ? "Checklist" : "Inbox"}</h2>
				<span>{progress}</span>
			</div>
			<TaskList
				complete={complete}
				completed={daily.completed}
				controls={orderControls(sort)}
				goals={goals}
				open={open}
				tasks={selected ? daily.planned : inbox}
			/>
			{selected === today ? (
				<>
					<Backlog
						agenda={props}
						tasks={openOn(tasks, yesterday)}
						title="From yesterday"
					/>
					<Backlog
						agenda={props}
						tasks={tasks.filter(
							(t) => !t.done && t.plannedDate && t.plannedDate < yesterday
						)}
						title="Earlier tasks"
					/>
				</>
			) : null}
		</>
	);
};
