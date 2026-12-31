import { LockKeyhole, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { matchesGoal } from "../journey";
import type { EventRow, Memory } from "../memories";
import { categories, preview } from "../memories";
import type { Store } from "../planner";
import { day } from "../planner";
import { readMilestones, readPhoto } from "../server/data";
import { Chapters } from "./chapters";
import { sendPhoto } from "./goal-board";
import "./memories.css";

export interface JournalProps {
	account: string;
	customize?: (
		id: string,
		title: string,
		cover: NonNullable<Store["chapterStyles"]>[string]["cover"]
	) => void;
	date?: string;
	goalId?: string;
	remove: (id: string) => void;
	revision: number;
	save: (entry: Memory) => void;
	store: Store;
	today: string;
}
const Photo = ({ id, alt }: { id: string; alt: string }) => {
	const [src, setSrc] = useState("");
	useEffect(() => {
		let active = true;
		const load = async () => {
			try {
				const value = await readPhoto({ data: id });
				if (active) {
					setSrc(value ? `data:image/jpeg;base64,${value}` : "error");
				}
			} catch {
				if (active) {
					setSrc("error");
				}
			}
		};
		load();
		return () => {
			active = false;
		};
	}, [id]);
	if (!src || src === "error") {
		return <p>{src ? "Photo unavailable" : "Loading photo…"}</p>;
	}
	return (
		<div
			aria-label={alt || "Memory photo"}
			className="entry-photo"
			role="img"
			style={{ backgroundImage: `url(${src})` }}
		/>
	);
};
const Reader = ({
	entry,
	edit,
	finish,
	props,
}: {
	entry: Memory;
	edit: () => void;
	finish: () => void;
	props: JournalProps;
}) => {
	const [confirm, setConfirm] = useState(false);
	const [reflection, setReflection] = useState("");
	return (
		<>
			<h2>{entry.category}</h2>
			<small>{entry.date}</small>
			{entry.photoId ? (
				<Photo alt={entry.alt} id={entry.photoId} key={entry.photoId} />
			) : null}
			<p>{entry.text}</p>
			{entry.need ? (
				<>
					<h3>What I need</h3>
					<p>{entry.need}</p>
				</>
			) : null}
			<h3>Looking back</h3>
			{entry.lookingBack.map((note) => (
				<div key={note.id}>
					<small>{note.date}</small>
					<p>{note.text}</p>
				</div>
			))}
			<label>
				Add a reflection
				<textarea
					maxLength={12_000}
					onChange={(e) => setReflection(e.target.value)}
					value={reflection}
				/>
			</label>
			<button
				className="primary"
				disabled={!reflection.trim()}
				onClick={() => {
					props.save({
						...entry,
						lookingBack: [
							...entry.lookingBack,
							{
								id: crypto.randomUUID(),
								date: props.today,
								text: reflection.trim(),
							},
						],
					});
					setReflection("");
				}}
				type="button"
			>
				Add reflection
			</button>
			{confirm ? (
				<div role="alert">
					<p>
						Delete this memory and all its reflections? This cannot be undone.
					</p>
					<button onClick={() => setConfirm(false)} type="button">
						Keep memory
					</button>
					<button
						onClick={() => {
							props.remove(entry.id);
							finish();
						}}
						type="button"
					>
						Confirm deletion
					</button>
				</div>
			) : (
				<div className="entry-tools">
					<button onClick={edit} type="button">
						Edit memory
					</button>
					<button onClick={() => setConfirm(true)} type="button">
						Delete memory
					</button>
				</div>
			)}
		</>
	);
};
const entryIdentity = (entry?: Memory) => ({
	id: entry?.id ?? crypto.randomUUID(),
	createdAt: entry?.createdAt ?? new Date().toISOString(),
	lookingBack: entry?.lookingBack ?? [],
});
const Editor = ({
	entry,
	props,
	finish,
	busy,
	setBusy,
}: {
	entry?: Memory;
	props: JournalProps;
	finish: () => void;
	busy: boolean;
	setBusy: (value: boolean) => void;
}) => {
	const [category, setCategory] = useState<Memory["category"]>(
		entry?.category ?? categories[0]
	);
	const [text, setText] = useState(entry?.text ?? "");
	const [need, setNeed] = useState(entry?.need ?? "");
	const [file, setFile] = useState<File>();
	const [removed, setRemoved] = useState(false);
	const [failed, setFailed] = useState(false);
	const challenge = category === "A challenge";
	const original = removed ? undefined : entry?.photoId;
	const hasText = Boolean(text.trim() || (challenge && need.trim()));
	const label = challenge ? "Just save this memory" : "Save memory";
	const action = failed ? "Retry upload" : label;
	return (
		<form
			onSubmit={async (event) => {
				event.preventDefault();
				if (busy) {
					return;
				}
				const fields = new FormData(event.currentTarget);
				const skip =
					event.nativeEvent instanceof SubmitEvent &&
					event.nativeEvent.submitter?.id === "without-photo";
				let photoId = skip ? undefined : original;
				if (file && !skip) {
					setBusy(true);
					try {
						photoId = await sendPhoto(file, props.account);
					} catch {
						setFailed(true);
						setBusy(false);
						return;
					}
				}
				if (!(hasText || photoId)) {
					return;
				}
				props.save({
					...entryIdentity(entry),
					date: String(fields.get("date")),
					goalId: String(fields.get("goal")),
					category,
					text: text.trim(),
					need: challenge ? need.trim() : "",
					photoId,
					alt: photoId ? String(fields.get("alt") ?? "") : "",
				});
				finish();
			}}
		>
			<h2>{entry ? "Edit memory" : "Add memory"}</h2>
			<fieldset disabled={busy}>
				<label>
					Date
					<input
						defaultValue={entry?.date ?? props.date ?? props.today}
						max={props.today}
						name="date"
						required
						type="date"
					/>
				</label>
				<label>
					Goal
					<select
						defaultValue={entry?.goalId ?? props.goalId ?? ""}
						name="goal"
					>
						<option value="">No goal</option>
						{props.store.goals.map((g) => (
							<option key={g.id} value={g.id}>
								{g.title}
							</option>
						))}
					</select>
				</label>
				<label>
					Category
					<select
						onChange={(e) => setCategory(categories[e.target.selectedIndex])}
						value={category}
					>
						{categories.map((c) => (
							<option key={c}>{c}</option>
						))}
					</select>
				</label>
				<label>
					{challenge ? "What happened?" : "Your memory"}
					<textarea
						maxLength={12_000}
						onChange={(e) => setText(e.target.value)}
						value={text}
					/>
				</label>
				{challenge ? (
					<label>
						What do you need right now?
						<textarea
							maxLength={12_000}
							onChange={(e) => setNeed(e.target.value)}
							value={need}
						/>
					</label>
				) : null}
				{original ? (
					<button onClick={() => setRemoved(true)} type="button">
						Remove photo
					</button>
				) : null}
				<label>
					Photo (optional)
					<input
						accept="image/jpeg,image/png,image/webp"
						onChange={(e) => {
							setFile(e.target.files?.[0]);
							setFailed(false);
						}}
						type="file"
					/>
				</label>
				{file || original ? (
					<label>
						Photo description
						<input defaultValue={entry?.alt} maxLength={300} name="alt" />
					</label>
				) : null}
				{failed ? (
					<p role="alert">
						Upload failed. Choose a JPEG, PNG or WebP up to 5 MB.{" "}
						<button disabled={!hasText} id="without-photo" type="submit">
							Save without photo
						</button>
					</p>
				) : null}
				<button
					className="primary"
					disabled={!(hasText || file || original)}
					type="submit"
				>
					{action}
				</button>
			</fieldset>
			{busy ? <p role="status">Saving photo…</p> : null}
		</form>
	);
};

const MemoryDialog = ({
	props,
	entry,
	finish,
}: {
	props: JournalProps;
	entry?: Memory;
	finish: () => void;
}) => {
	const ref = useRef<HTMLDialogElement>(null);
	const [edit, setEdit] = useState(false);
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		ref.current?.showModal();
	}, []);
	return (
		<dialog
			aria-label="Memory"
			className="modal journal-dialog"
			onCancel={(e) => {
				if (busy) {
					e.preventDefault();
				} else {
					finish();
				}
			}}
			ref={ref}
		>
			<button
				aria-label="Close memory"
				disabled={busy}
				onClick={finish}
				type="button"
			>
				<X />
			</button>
			{entry && !edit ? (
				<Reader
					edit={() => setEdit(true)}
					entry={entry}
					finish={finish}
					props={props}
				/>
			) : (
				<Editor
					busy={busy}
					entry={entry}
					finish={finish}
					props={props}
					setBusy={setBusy}
				/>
			)}
		</dialog>
	);
};

const eventLabel = (event: EventRow) => {
	if (event.destination) {
		return `Changed direction to ${event.destinationTitle}`;
	}
	if (event.kind === "milestone.practiced") {
		return "First milestone practice";
	}
	if (event.kind === "goal.created") {
		return "Goal created";
	}
	return event.value === "achieved"
		? "Output verified"
		: `Goal status · ${event.value}`;
};

export const Memories = (props: JournalProps) => {
	const { account, store, revision, date, goalId } = props;
	const [selected, setSelected] = useState<string | null>(null);
	const [events, setEvents] = useState<EventRow[]>([]);
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		let active = true;
		const load = async () => {
			try {
				const rows = await readMilestones({ data: { account, revision } });
				if (active) {
					setEvents(rows);
					setFailed(false);
				}
			} catch {
				if (active) {
					setFailed(true);
				}
			}
		};
		load();
		return () => {
			active = false;
		};
	}, [account, revision]);
	const entries = (store.memories ?? [])
		.filter(
			(m) => (!date || m.date === date) && (!goalId || m.goalId === goalId)
		)
		.sort(
			(a, b) =>
				b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
		);
	const automatic = events.filter(
		(event) =>
			event.kind !== "journey.start" &&
			matchesGoal(event, goalId ?? "") &&
			(!date || day(new Date(event.occurred), store.timeZone) === date)
	);
	return (
		<section className="journal">
			<header>
				<h3>{props.customize ? "Chapters" : "Memories"}</h3>
				<button
					className="primary"
					onClick={() => setSelected("")}
					type="button"
				>
					Add memory
				</button>
			</header>
			{props.customize ? (
				<Chapters
					customize={props.customize}
					entries={entries}
					events={events}
					open={setSelected}
					store={store}
				/>
			) : (
				entries.map((entry) => (
					<button
						className="memory"
						key={entry.id}
						onClick={() => setSelected(entry.id)}
						type="button"
					>
						<small>
							{entry.category === "A challenge" ? (
								<LockKeyhole size={14} />
							) : null}{" "}
							{entry.category} · {entry.date}
						</small>
						<strong>{preview(entry)}</strong>
					</button>
				))
			)}
			{failed ? <p>Goal activity unavailable.</p> : null}
			{!props.customize && automatic.length > 0 ? (
				<details>
					<summary>Automatic memories ({automatic.length})</summary>
					{automatic.map((event) => (
						<p key={event.sequence}>
							{day(new Date(event.occurred), store.timeZone)} ·{" "}
							{eventLabel(event)} ·{" "}
							{event.title ??
								store.goals.find((g) => g.id === event.goalId)?.title ??
								"Goal"}
						</p>
					))}
				</details>
			) : null}
			{selected === null ? null : (
				<MemoryDialog
					entry={entries.find((m) => m.id === selected)}
					finish={() => setSelected(null)}
					props={props}
				/>
			)}
		</section>
	);
};
