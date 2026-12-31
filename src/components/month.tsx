import {
	ArrowRight,
	CalendarCheck,
	CheckCircle,
	ChevronLeft,
	ChevronRight,
	Flag,
	NotebookPen,
	Undo2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { monday, offsetDay } from "../checklist";
import type { Change } from "../diary";
import { diaryFor } from "../diary";
import type { Store, Task } from "../planner";
import { readPlanChanges } from "../server/data";
import { orderControls } from "./agenda";
import type { JournalProps } from "./memories";
import { Memories } from "./memories";
import "./month.css";

interface Props {
	add: () => void;
	complete: (task: Task) => void;
	date: string;
	filter: string;
	journal: JournalProps;
	move: (ids: string[], date?: string) => void;
	open: (id: string) => void;
	revision: number;
	select: (day: string) => void;
	setFilter: (id: string) => void;
	sort: (task: Task, direction: number) => void;
	store: Store;
	today: string;
}
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
	new Date(date).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
const icons = new Map([
	["Planned", CalendarCheck],
	["Completed", CheckCircle],
	["Deadline", Flag],
	["Notes", NotebookPen],
	["Plan change", ArrowRight],
]);
const DayCell = ({
	date,
	selected,
	today,
	select,
	kinds,
}: {
	date: string;
	selected: string;
	today: string;
	select: Props["select"];
	kinds?: Set<string>;
}) => {
	const labels = Array.from(kinds ?? []);
	return (
		<button
			aria-current={date === today ? "date" : undefined}
			aria-label={[format(date, { dateStyle: "full" }), ...labels].join(", ")}
			aria-pressed={date === selected}
			onClick={() => select(date)}
			type="button"
		>
			{Number(date.slice(-2))}
			<span aria-hidden="true">
				{labels.map((kind) => {
					const Icon = icons.get(kind);
					return Icon ? <Icon key={kind} size={10} /> : null;
				})}
			</span>
		</button>
	);
};

const Diary = ({
	props,
	day,
}: {
	props: Props;
	day: ReturnType<typeof diaryFor>;
}) => {
	const { date, today, move, open, complete, sort, add } = props;
	const active = day.planned.filter((t) => !t.done);
	const editable = date >= today;
	return (
		<section aria-label="Daily diary" className="diary">
			<h2>
				{format(date, { weekday: "long", month: "short", day: "numeric" })}
			</h2>
			{editable ? (
				<div className="day-actions">
					<button className="primary" onClick={add} type="button">
						New task
					</button>
					<select
						aria-label="From Inbox"
						disabled={!day.inbox.length}
						onChange={(e) => {
							if (e.target.value) {
								move([e.target.value], date);
							}
						}}
						value=""
					>
						<option value="">From Inbox ({day.inbox.length})</option>
						{day.inbox.map((t) => (
							<option key={t.id} value={t.id}>
								{t.title}
							</option>
						))}
					</select>
				</div>
			) : null}
			<h3>Planned</h3>
			{day.planned.length === 0 && day.changes.length === 0 ? (
				<p>Nothing planned</p>
			) : null}
			{day.planned.map((t) => (
				<div className="task" key={t.id}>
					{t.done ? (
						<CheckCircle aria-label="Done" size={20} />
					) : (
						<input
							aria-label={t.title}
							className="task-toggle"
							onChange={() => complete(t)}
							type="checkbox"
						/>
					)}
					<button
						className="task-name"
						onClick={() => open(t.id)}
						type="button"
					>
						<strong>{t.title}</strong>
					</button>
					{t.done
						? null
						: orderControls(sort)(t, active.indexOf(t), active.length)}
				</div>
			))}
			{day.changes.map((e) => (
				<p key={e.sequence}>
					{e.title} ·{" "}
					{e.destination ? `Rescheduled to ${e.destination}` : "Moved to Inbox"}
				</p>
			))}
			{day.deadlines.length > 0 ? (
				<>
					<h3>Goal deadlines</h3>
					{day.deadlines.map((g) => (
						<p key={g.id}>
							<Flag size={15} /> {g.title}
						</p>
					))}
				</>
			) : null}
			{date <= today ? (
				<>
					<h3>Completed ({day.completed.length})</h3>
					{day.completed.map((t) => (
						<div className="task" key={t.id}>
							<button
								className="task-name"
								onClick={() => open(t.id)}
								type="button"
							>
								<strong>{t.title}</strong>
							</button>
							<button
								aria-label={`Reopen ${t.title}`}
								className="reopen"
								onClick={() => complete(t)}
								type="button"
							>
								<Undo2 size={17} />
							</button>
						</div>
					))}
					<h3>Notes</h3>
					<Memories {...props.journal} date={date} goalId={props.filter} />
					{day.notes.length > 0 ? <h3>Task reflections</h3> : null}
					{day.notes.map((t) => (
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
			) : null}
		</section>
	);
};

export const Month = (props: Props) => {
	const { date, today, select, store, filter, setFilter, revision } = props;
	const period = date.slice(0, 7);
	const first = `${period}-01`;
	const start = monday(first);
	const next = offsetDay(first, 32).slice(0, 7);
	const [history, setHistory] = useState<Change[]>([]);
	const [failed, setFailed] = useState(false);
	const [retry, setRetry] = useState(0);
	// biome-ignore lint/correctness/useExhaustiveDependencies: refresh the history after a successful save or manual retry
	useEffect(() => {
		let ignore = false;
		const load = async () => {
			try {
				const events = await readPlanChanges({ data: period });
				if (!ignore) {
					setHistory(events);
					setFailed(false);
				}
			} catch {
				if (!ignore) {
					setFailed(true);
				}
			}
		};
		load();
		return () => {
			ignore = true;
		};
	}, [period, revision, retry]);
	const day = diaryFor(store, filter, date, history);
	const days = Array.from({ length: 42 }, (_, i) => offsetDay(start, i)).filter(
		(d) => d.slice(0, 7) < next
	);
	return (
		<>
			<div className="calendar-title">
				<h1>Calendar</h1>
				<select
					aria-label="Filter by goal"
					onChange={(e) => setFilter(e.target.value)}
					value={filter}
				>
					<option value="">All goals</option>
					{store.goals.map((g) => (
						<option key={g.id} value={g.id}>
							{g.title}
						</option>
					))}
				</select>
			</div>
			<div className="calendar-layout">
				<div>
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
								<DayCell
									date={d}
									key={d}
									kinds={day.markers.get(d)}
									select={select}
									selected={date}
									today={today}
								/>
							) : (
								<span key={d} />
							)
						)}
					</div>
					<div className="calendar-key">
						{Array.from(icons, ([name, Icon]) => (
							<span key={name}>
								<Icon size={13} />
								{name}
							</span>
						))}
					</div>
					{failed ? (
						<button onClick={() => setRetry((n) => n + 1)} type="button">
							Retry loading plan changes
						</button>
					) : null}
				</div>
				<Diary day={day} props={props} />
			</div>
		</>
	);
};
