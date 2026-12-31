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

export const QuickAdd = ({
	date,
	goalId,
	goals,
	close,
	create,
}: {
	date: string;
	goalId: string;
	goals: Goal[];
	close: () => void;
	create: (task: Task) => void;
}) => {
	const dialog = useRef<HTMLDialogElement>(null);
	const [title, setTitle] = useState("");
	const [plannedDate, setDate] = useState(date);
	const [selected, setSelected] = useState(goalId);
	useEffect(() => {
		dialog.current?.showModal();
	}, []);
	return (
		<dialog
			aria-labelledby="quick-title"
			className="modal quick-add"
			onCancel={close}
			ref={dialog}
		>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					if (!title.trim()) {
						return;
					}
					create({
						id: crypto.randomUUID(),
						title: title.trim(),
						goalId: selected,
						plannedDate: plannedDate || undefined,
						done: false,
						order: 0,
						sessions: [],
						reflection: "",
						description: "",
						milestoneId: "",
					});
				}}
			>
				<h2 id="quick-title">Quick Add</h2>
				<label>
					Task title
					<input
						onChange={(e) => setTitle(e.target.value)}
						placeholder="Read 10 pages"
						required
						value={title}
					/>
				</label>
				<label>
					Plan for (optional)
					<input
						onChange={(e) => setDate(e.target.value)}
						type="date"
						value={plannedDate}
					/>
				</label>
				{goals.length > 0 ? (
					<label>
						Goal (optional)
						<select
							onChange={(e) => setSelected(e.target.value)}
							value={selected}
						>
							<option value="">Personal task</option>
							{goals.map((g) => (
								<option key={g.id} value={g.id}>
									{g.title}
								</option>
							))}
						</select>
					</label>
				) : null}
				<div className="actions">
					<button onClick={close} type="button">
						Cancel
					</button>
					<button className="primary" disabled={!title.trim()} type="submit">
						Save
					</button>
				</div>
			</form>
		</dialog>
	);
};
