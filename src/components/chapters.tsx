import { useState } from "react";
import { chaptersFor, matchesGoal } from "../journey";
import type { EventRow, Memory } from "../memories";
import { preview } from "../memories";
import type { Store } from "../planner";
import { day } from "../planner";
import { Cover } from "./goal-board";
import type { JournalProps } from "./memories";
import "./chapters.css";

interface Props {
	customize: NonNullable<JournalProps["customize"]>;
	entries: Memory[];
	events: EventRow[];
	open: (id: string) => void;
	store: Store;
}
const options = ["auto", "valley", "lesson", "finished", "studies"] as const;
const describe = (event: EventRow, store: Store) => {
	const title =
		event.title ??
		store.goals.find((g) => g.id === event.goalId)?.title ??
		"Goal";
	if (event.destination) {
		return `${title} → ${event.destinationTitle}`;
	}
	if (event.kind === "milestone.practiced") {
		return `Milestone practiced · ${title}`;
	}
	if (event.kind === "goal.created") {
		return `Goal created · ${title}`;
	}
	return `${title} · ${event.value}`;
};
type Chapter = ReturnType<typeof chaptersFor>["chapters"][number];
const Card = ({
	chapter,
	index,
	filter,
	props,
	children,
}: {
	chapter: Chapter;
	index: number;
	filter: string;
	props: Props;
	children: React.ReactNode;
}) => {
	const { store, customize } = props;
	const [edit, setEdit] = useState(false);
	const style = store.chapterStyles?.[chapter.id];
	const cover = style?.cover ?? "auto";
	const title = style?.title || chapter.title;
	const events = chapter.events.filter((event) => matchesGoal(event, filter));
	const memories = chapter.memories.filter(
		(m) => !filter || filter === m.goalId
	);
	const achieved = new Set(
		events.filter((e) => e.value === "achieved").map((e) => e.goalId)
	).size;
	const [primary] = chapter.events;
	const goal = store.goals.find(
		(g) => g.id === (primary?.destination ?? primary?.goalId)
	);
	const picture = cover === "auto" ? "valley" : cover;
	const rangeEnd = chapter.end
		? day(new Date(chapter.end), store.timeZone)
		: "Current";
	return (
		<article className="chapter">
			{cover === "auto" && goal?.coverId ? (
				<Cover goal={goal} />
			) : (
				<div
					className="goal-cover"
					style={{ backgroundImage: `url(/forest/${picture}.webp)` }}
				/>
			)}
			<small>
				CHAPTER {String(index + 1).padStart(2, "0")} ·{" "}
				{day(new Date(chapter.start), store.timeZone)} – {rangeEnd}
			</small>
			<h2>{title}</h2>
			<p>
				Goals achieved · {achieved}　 Memories · {memories.length}
			</p>
			<button onClick={() => setEdit(!edit)} type="button">
				Edit chapter
			</button>
			{edit ? (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						const data = new FormData(e.currentTarget);
						customize(
							chapter.id,
							String(data.get("title")).trim(),
							options.find((o) => o === data.get("cover")) ?? "auto"
						);
						setEdit(false);
					}}
				>
					<label>
						Chapter title
						<input defaultValue={title} maxLength={120} name="title" required />
					</label>
					<label>
						Cover
						<select defaultValue={cover} name="cover">
							{options.map((option) => (
								<option key={option}>{option}</option>
							))}
						</select>
					</label>
					<button type="submit">Save chapter</button>
				</form>
			) : null}
			{children}
		</article>
	);
};
export const Chapters = (props: Props) => {
	const { events, entries, store, open } = props;
	const [filter, setFilter] = useState("");
	const timeline = chaptersFor(events, entries, store.timeZone);
	const renderEvents = (list: EventRow[]) =>
		list
			.filter((e) => matchesGoal(e, filter))
			.map((e) => {
				const result = store.goals.find(
					(g) => g.id === e.goalId && e.value === "achieved"
				);
				return (
					<div className="event-line" key={e.actionId}>
						<small>{day(new Date(e.occurred), store.timeZone)}</small>
						{describe(e, store)}
						{result?.resultId ? (
							<Cover
								goal={{
									...result,
									coverId: result.resultId,
									coverAlt: result.title,
								}}
							/>
						) : null}
					</div>
				);
			});
	const renderNotes = (list: Memory[]) =>
		list
			.filter((m) => !filter || m.goalId === filter)
			.map((m) => (
				<button
					className="memory"
					key={m.id}
					onClick={() => open(m.id)}
					type="button"
				>
					<small>
						{m.date} · {m.category}
					</small>
					<strong>{preview(m)}</strong>
				</button>
			));
	return (
		<div className="chapters">
			<label>
				Filter by goal
				<select onChange={(e) => setFilter(e.target.value)} value={filter}>
					<option value="">All goals</option>
					{store.goals.map((g) => (
						<option key={g.id} value={g.id}>
							{g.title}
						</option>
					))}
				</select>
			</label>
			{timeline.chapters.length === 0 ? (
				<p>
					Your first goal starts your first chapter. You can save memories
					anytime.
				</p>
			) : null}
			{timeline.chapters
				.map((chapter, index) => (
					<Card
						chapter={chapter}
						filter={filter}
						index={index}
						key={chapter.id}
						props={props}
					>
						{renderEvents(chapter.events)}
						{renderNotes(chapter.memories)}
					</Card>
				))
				.reverse()}
			{timeline.between.length > 0 ? (
				<>
					<h3>Between chapters</h3>
					{renderNotes(timeline.between)}
				</>
			) : null}
			{timeline.earlier.length > 0 ? (
				<>
					<h3>Earlier memories</h3>
					{renderNotes(timeline.earlier)}
				</>
			) : null}
			{renderEvents(timeline.outside)}
		</div>
	);
};
