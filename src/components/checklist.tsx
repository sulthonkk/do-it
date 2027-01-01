import {
	CalendarDays,
	Check,
	CircleCheck,
	CirclePlus,
	PencilLine,
	Plus,
	Target,
	Trash2,
	X,
} from "lucide-react";
import { offsetDay } from "../checklist";
import "./task-dialog.css";
import { useEffect, useRef, useState } from "react";
import type { Goal, Task } from "../planner";

interface ListProps {
	complete: (task: Task) => void;
	completed?: Task[];
	controls?: (task: Task, index: number, total: number) => React.ReactNode;
	goals: Goal[];
	open: (id: string) => void;
	tasks: Task[];
}
export const TaskList = ({
	tasks,
	controls,
	completed,
	goals,
	open,
	complete,
}: ListProps) => {
	const active = tasks.filter((t) => !t.done);
	const done = completed ?? tasks.filter((t) => t.done);
	const row = (item: Task, index: number) => (
		<div className={item.done ? "task done" : "task"} key={item.id}>
			<input
				aria-label={item.title}
				checked={item.done}
				className="task-toggle"
				onChange={() => complete(item)}
				type="checkbox"
			/>
			<button className="task-name" onClick={() => open(item.id)} type="button">
				<strong>{item.title}</strong>
				<small>
					{goals.find((g) => g.id === item.goalId)?.title ?? "Personal task"}
				</small>
			</button>
			{item.done ? null : controls?.(item, index, active.length)}
		</div>
	);
	return (
		<div className="tasks">
			{active.map(row)}
			{active.length === 0 && done.length === 0 ? (
				<p className="quiet">No open tasks.</p>
			) : null}
			{done.length > 0 ? (
				<details className="completed" open>
					<summary>Completed ({done.length})</summary>
					{done.map(row)}
				</details>
			) : null}
		</div>
	);
};

type TaskFields = Pick<
	Task,
	"title" | "description" | "goalId" | "plannedDate"
>;

export const TaskDetails = ({
	children,
	close,
}: {
	children: React.ReactNode;
	close: () => void;
}) => {
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		dialog.current?.showModal();
	}, []);
	return (
		<dialog
			aria-labelledby="task-details-title"
			className="task-sheet"
			onCancel={close}
			ref={dialog}
		>
			<header>
				<CircleCheck />
				<h2 id="task-details-title">Task details</h2>
				<button aria-label="Close" onClick={close} type="button">
					<X />
				</button>
			</header>
			{children}
		</dialog>
	);
};

export const TaskProperties = ({
	date,
	goalId,
	goals,
	setDate,
	setGoal,
	today,
}: {
	date: string;
	goalId: string;
	goals: Goal[];
	setDate: (date: string) => void;
	setGoal: (id: string) => void;
	today?: string;
}) => {
	const missingGoal = goalId && !goals.some((g) => g.id === goalId);
	return (
		<div className="task-properties">
			<label>
				<CalendarDays />
				Plan for
				<input
					onChange={(e) => setDate(e.target.value)}
					type="date"
					value={date}
				/>
			</label>
			{today !== undefined && (
				<div className="task-shortcuts">
					{[
						["Today", today],
						["Tomorrow", offsetDay(today, 1)],
						["No date", ""],
					].map(([label, value]) => (
						<button
							aria-pressed={date === value}
							key={label}
							onClick={() => setDate(value)}
							type="button"
						>
							{label}
						</button>
					))}
				</div>
			)}
			<label>
				<Target />
				Goal
				<select onChange={(e) => setGoal(e.target.value)} value={goalId}>
					<option value="">Personal task</option>
					{Boolean(missingGoal) && (
						<option value={goalId}>Unavailable goal</option>
					)}
					{goals.map((g) => (
						<option key={g.id} value={g.id}>
							{g.title}
						</option>
					))}
				</select>
			</label>
		</div>
	);
};

export const DeleteTask = ({
	confirm,
	task,
}: {
	confirm: () => void;
	task: Task;
}) => {
	const dialog = useRef<HTMLDialogElement>(null);
	return (
		<>
			<button
				className="remove-task"
				onClick={() => dialog.current?.showModal()}
				type="button"
			>
				<Trash2 />
				Delete task
			</button>
			<dialog
				aria-labelledby="delete-task-title"
				className="task-sheet task-confirm"
				ref={dialog}
			>
				<Trash2 />
				<h2 id="delete-task-title">Delete this task?</h2>
				<strong>“{task.title}”</strong>
				<p>Its schedule and reflection will also be deleted.</p>
				<div className="task-buttons">
					<button onClick={() => dialog.current?.close()} type="button">
						Cancel
					</button>
					<button className="confirm-remove" onClick={confirm} type="button">
						<Trash2 />
						Delete task
					</button>
				</div>
			</dialog>
		</>
	);
};

export const TaskForm = ({
	today,
	date,
	goalId,
	goals,
	close,
	save,
	task,
}: {
	today: string;
	date: string;
	goalId: string;
	goals: Goal[];
	close: () => void;
	save: (fields: TaskFields) => void;
	task?: Task;
}) => {
	const dialog = useRef<HTMLDialogElement>(null);
	const titleInput = useRef<HTMLInputElement>(null);
	const [title, setTitle] = useState(task?.title ?? "");
	const [description, setDescription] = useState(task?.description ?? "");
	const [plannedDate, setDate] = useState(task?.plannedDate ?? date);
	const [selected, setSelected] = useState(task?.goalId ?? goalId);

	useEffect(() => {
		dialog.current?.showModal();
		titleInput.current?.focus();
	}, []);
	return (
		<dialog
			aria-labelledby="task-form-title"
			className="task-sheet"
			onCancel={close}
			ref={dialog}
		>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					if (!title.trim()) {
						return;
					}
					save({
						title: title.trim(),
						goalId: selected,
						plannedDate: plannedDate || undefined,
						description,
					});
				}}
			>
				<header>
					{task ? <PencilLine /> : <CirclePlus />}
					<h2 id="task-form-title">{task ? "Edit task" : "New task"}</h2>
					<button aria-label="Close" onClick={close} type="button">
						<X />
					</button>
				</header>
				<div className="task-body">
					<input
						aria-label="Task title"
						className="task-heading"
						onChange={(e) => setTitle(e.target.value)}
						placeholder="Task title"
						ref={titleInput}
						required
						value={title}
					/>
					<textarea
						aria-label="Description"
						onChange={(e) => setDescription(e.target.value)}
						placeholder="Add a description…"
						rows={2}
						value={description}
					/>
					<TaskProperties
						date={plannedDate}
						goalId={selected}
						goals={goals}
						setDate={setDate}
						setGoal={setSelected}
						today={today}
					/>
				</div>
				<div className="task-buttons">
					<button onClick={close} type="button">
						Cancel
					</button>
					<button
						className="task-primary"
						disabled={!title.trim()}
						type="submit"
					>
						{task ? (
							<>
								<Check />
								Save changes
							</>
						) : (
							<>
								<Plus />
								Add task
							</>
						)}
					</button>
				</div>
			</form>
		</dialog>
	);
};
