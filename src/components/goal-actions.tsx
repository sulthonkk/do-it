import { useRef, useState } from "react";
import type { Direction } from "../journey";
import { deleteGoal, redirectGoal } from "../journey";
import type { Goal, Store } from "../planner";
import { Cover, sendPhoto } from "./goal-board";

interface Props {
	account: string;
	apply: (next: Store | ((current: Store) => Store)) => void;
	goal: Goal;
	onDeleted: () => void;
	open: (id: string) => void;
	store: Store;
}

const DirectionForm = ({
	source,
	store,
	submit,
	close,
}: {
	source: Goal;
	store: Store;
	submit: (plan: Direction) => void;
	close: () => void;
}) => {
	const [title, setTitle] = useState("");
	const [milestones, setMilestones] = useState<string[]>([]);
	const [tasks, setTasks] = useState<string[]>([]);
	const [preview, setPreview] = useState(false);
	const [reason, setReason] = useState("");
	const pending = store.tasks.filter((t) => t.goalId === source.id && !t.done);
	const mark = (list: string[], id: string) =>
		list.includes(id) ? list.filter((v) => v !== id) : [...list, id];
	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				if (!title.trim()) {
					return;
				}
				if (!preview) {
					setPreview(true);
					return;
				}
				submit({ id: crypto.randomUUID(), title, reason, tasks, milestones });
			}}
		>
			<h2>{preview ? "Review changes" : "Change direction"}</h2>
			{preview ? (
				<>
					<p>
						{source.title} → {title}
					</p>
					<p>
						{milestones.length} milestones and {tasks.length} open tasks will
						move. Completed tasks and memories stay with the original goal.
					</p>
				</>
			) : (
				<>
					<label>
						New goal title
						<input
							onChange={(e) => setTitle(e.target.value)}
							required
							value={title}
						/>
					</label>
					<label>
						Reason (optional)
						<textarea
							onChange={(e) => setReason(e.target.value)}
							value={reason}
						/>
					</label>
				</>
			)}
			<h3>Milestones</h3>
			{source.milestones
				.filter((m) => !preview || milestones.includes(m.id))
				.map((m) => (
					<label className="transfer" key={m.id}>
						<input
							checked={milestones.includes(m.id)}
							disabled={preview}
							onChange={() => {
								setMilestones(mark(milestones, m.id));
								const linked = pending
									.filter((t) => t.milestoneId === m.id)
									.map((t) => t.id);
								setTasks(
									milestones.includes(m.id)
										? tasks.filter((id) => !linked.includes(id))
										: [...new Set([...tasks, ...linked])]
								);
							}}
							type="checkbox"
						/>
						{m.title} · {m.steps.filter((s) => s.done).length}/{m.steps.length}
					</label>
				))}
			<h3>Open tasks</h3>
			{pending
				.filter((t) => !preview || tasks.includes(t.id))
				.map((t) => (
					<label className="transfer" key={t.id}>
						<input
							checked={tasks.includes(t.id)}
							disabled={preview}
							onChange={() => setTasks(mark(tasks, t.id))}
							type="checkbox"
						/>
						{t.title} · {t.plannedDate || "Inbox"}{" "}
						{source.milestones.find((m) => m.id === t.milestoneId)?.title}
					</label>
				))}
			<div className="actions">
				<button onClick={close} type="button">
					Cancel
				</button>
				{preview ? (
					<button onClick={() => setPreview(false)} type="button">
						Back
					</button>
				) : null}
				<button className="primary" disabled={!title.trim()} type="submit">
					{preview ? "Confirm change" : "Preview"}
				</button>
			</div>
		</form>
	);
};

const ResultPhoto = ({
	account,
	goal,
	onSave,
}: {
	account: string;
	goal: Goal;
	onSave: (id?: string) => void;
}) => {
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);
	return (
		<section>
			<h3>Achievement photo</h3>
			{goal.resultId ? (
				<>
					<Cover
						goal={{ ...goal, coverId: goal.resultId, coverAlt: goal.title }}
					/>
					<button onClick={() => onSave()} type="button">
						Remove photo
					</button>
				</>
			) : null}
			<label>
				Add achievement photo (optional)
				<input
					accept="image/jpeg,image/png,image/webp"
					disabled={busy}
					onChange={async (e) => {
						const file = e.target.files?.[0];
						if (!file) {
							return;
						}
						e.target.value = "";
						setBusy(true);
						try {
							onSave(await sendPhoto(file, account));
							setFailed(false);
						} catch {
							setFailed(true);
						} finally {
							setBusy(false);
						}
					}}
					type="file"
				/>
			</label>
			{failed ? <p role="alert">Upload failed. Try another photo.</p> : null}
		</section>
	);
};

const DeleteGoal = ({ goal, confirm }: { goal: Goal; confirm: () => void }) => {
	const dialog = useRef<HTMLDialogElement>(null);
	return (
		<>
			<button onClick={() => dialog.current?.showModal()} type="button">
				Delete goal
			</button>
			<dialog
				aria-labelledby="delete-goal-title"
				className="modal"
				ref={dialog}
			>
				<h2 id="delete-goal-title">Delete {goal.title} permanently?</h2>
				<p>
					This removes the goal, milestones, video progress and unshared goal
					photos. Its name disappears from automatic history. Any previous goal
					pointing here becomes released.
				</p>
				<p>
					Tasks and memories stay without this link. Reflections and weekly
					reviews are kept. This cannot be undone.
				</p>
				<div className="actions">
					<button onClick={() => dialog.current?.close()} type="button">
						Cancel
					</button>
					<button onClick={confirm} type="button">
						Delete permanently
					</button>
				</div>
			</dialog>
		</>
	);
};

export const GoalActions = ({
	goal,
	store,
	apply,
	open,
	account,
	onDeleted,
}: Props) => {
	const dialog = useRef<HTMLDialogElement>(null);
	const [direction, setDirection] = useState(false);
	const predecessor = store.goals.find((g) => g.successorId === goal.id);
	const successor = store.goals.find((g) => g.id === goal.successorId);
	const status = (value: Goal["status"]) =>
		apply({
			...store,
			goals: store.goals.map((g) =>
				g.id === goal.id ? { ...g, status: value } : g
			),
		});
	const close = () => {
		dialog.current?.close();
		setDirection(false);
	};
	return (
		<div className="goal-actions">
			<DeleteGoal
				confirm={() => {
					apply((current) => deleteGoal(current, goal.id));
					onDeleted();
				}}
				goal={goal}
			/>
			{goal.status === "active" ? (
				<>
					<button onClick={() => status("paused")} type="button">
						Pause
					</button>
					<button
						onClick={() => {
							setDirection(true);
							dialog.current?.showModal();
						}}
						type="button"
					>
						Change direction
					</button>
					<button onClick={() => dialog.current?.showModal()} type="button">
						Let go
					</button>
				</>
			) : null}
			{goal.status === "paused" ? (
				<button onClick={() => status("active")} type="button">
					Resume
				</button>
			) : null}
			{predecessor ? (
				<button onClick={() => open(predecessor.id)} type="button">
					From {predecessor.title}
				</button>
			) : null}
			{successor ? (
				<button onClick={() => open(successor.id)} type="button">
					Continue to {successor.title}
				</button>
			) : null}
			{goal.reason ? <p>{goal.reason}</p> : null}
			{goal.verified ? (
				<ResultPhoto
					account={account}
					goal={goal}
					key={goal.id}
					onSave={(resultId) =>
						apply((current) => ({
							...current,
							goals: current.goals.map((g) =>
								g.id === goal.id ? { ...g, resultId } : g
							),
						}))
					}
				/>
			) : null}
			<dialog className="modal" onCancel={close} ref={dialog}>
				{direction ? (
					<DirectionForm
						close={close}
						source={goal}
						store={store}
						submit={(plan) => {
							apply((current) => redirectGoal(current, goal.id, plan));
							close();
							open(plan.id);
						}}
					/>
				) : (
					<>
						<h2>Let go of this goal?</h2>
						<p>Your tasks, progress and memories will stay available.</p>
						<div className="actions">
							<button onClick={close} type="button">
								Cancel
							</button>
							<button
								className="primary"
								onClick={() => {
									status("released");
									close();
								}}
								type="button"
							>
								Confirm let go
							</button>
						</div>
					</>
				)}
			</dialog>
		</div>
	);
};
