import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Goal, Store } from "../planner";
import { readPhoto, storePhoto } from "../server/data";

const covers = ["valley", "lesson", "studies"];
export const Cover = ({ goal }: { goal: Goal }) => {
	const [photo, setPhoto] = useState("");
	const { coverId } = goal;
	useEffect(() => {
		let ignore = false;
		const load = async () => {
			setPhoto("");
			if (!coverId) {
				return;
			}
			try {
				const data = await readPhoto({ data: coverId });
				if (data && !ignore) {
					setPhoto(`data:image/jpeg;base64,${data}`);
				}
			} catch {
				if (!ignore) {
					setPhoto("");
				}
			}
		};
		load();
		return () => {
			ignore = true;
		};
	}, [coverId]);
	const fallback = covers[goal.id.charCodeAt(0) % covers.length];
	return (
		<div
			aria-label={photo ? goal.coverAlt || goal.title : "Forest illustration"}
			className="goal-cover"
			role="img"
			style={{ backgroundImage: `url(${photo || `/forest/${fallback}.webp`})` }}
		/>
	);
};

export const sendPhoto = async (file: File, account: string) => {
	if (
		!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
		file.size > 5_000_000
	) {
		throw new Error("Choose a JPEG, PNG or WebP up to 5 MB.");
	}
	const source = await createImageBitmap(file);
	const scale = Math.min(1, 960 / Math.max(source.width, source.height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(source.width * scale));
	canvas.height = Math.max(1, Math.round(source.height * scale));
	const context = canvas.getContext("2d");
	if (!context) {
		source.close();
		throw new Error("No canvas");
	}
	context.fillStyle = "#fff";
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.drawImage(source, 0, 0, canvas.width, canvas.height);
	source.close();
	const [, image] = canvas.toDataURL("image/jpeg", 0.82).split(",");
	return await storePhoto({ data: { account, image } });
};

export const GoalForm = ({
	account,
	goal,
	close,
	save,
}: {
	account: string;
	goal?: Goal;
	close: () => void;
	save: (value: Goal) => void;
}) => {
	const ref = useRef<HTMLDialogElement>(null);
	const submitLabel = goal ? "Save changes" : "Create goal";
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);
	const actionLabel = failed ? "Retry" : submitLabel;
	const [file, setFile] = useState<File>();
	useEffect(() => {
		ref.current?.showModal();
	}, []);
	return (
		<dialog
			className="modal goal-form"
			onCancel={(e) => {
				if (busy) {
					e.preventDefault();
				} else {
					close();
				}
			}}
			ref={ref}
		>
			<form
				onSubmit={async (e) => {
					e.preventDefault();
					const fields = new FormData(e.currentTarget);
					const value = (name: string) => String(fields.get(name) ?? "").trim();
					if (!value("title") || busy) {
						return;
					}
					const skip =
						e.nativeEvent instanceof SubmitEvent &&
						e.nativeEvent.submitter?.id === "skip-cover";
					let coverId = goal?.coverId;
					if (file && !skip) {
						setBusy(true);
						try {
							coverId = await sendPhoto(file, account);
						} catch {
							setFailed(true);
							setBusy(false);
							return;
						}
					}
					save({
						id: goal?.id ?? crypto.randomUUID(),
						title: value("title"),
						why: value("why"),
						output: value("output"),
						deadline: value("date"),
						milestones: goal?.milestones ?? [],
						youtube: goal?.youtube ?? "",
						horizon: goal?.horizon ?? "custom",
						status: goal?.status ?? "active",
						verified: goal?.verified ?? false,
						successorId: goal?.successorId,
						reason: goal?.reason,
						resultId: goal?.resultId,
						coverId,
						coverAlt: value("alt"),
					});
				}}
			>
				<h2>{goal ? "Edit goal" : "New goal"}</h2>
				<fieldset disabled={busy}>
					<label>
						Goal name
						<input
							defaultValue={goal?.title}
							name="title"
							pattern=".*\S.*"
							placeholder="Paint a forest series"
							required
						/>
					</label>
					<label>
						My Why
						<textarea
							defaultValue={goal?.why}
							name="why"
							placeholder="Why does this matter to you?"
						/>
					</label>
					<label>
						Target date (optional)
						<input defaultValue={goal?.deadline} name="date" type="date" />
					</label>
					<label>
						Learning output
						<input
							defaultValue={goal?.output}
							name="output"
							placeholder="What will you make or demonstrate?"
							readOnly={goal?.verified}
						/>
					</label>
					<label>
						Cover photo (optional)
						<input
							accept="image/png,image/jpeg,image/webp"
							onChange={(e) => {
								setFile(e.target.files?.[0]);
								setFailed(false);
							}}
							type="file"
						/>
					</label>
					<label>
						Photo description
						<input defaultValue={goal?.coverAlt} name="alt" />
					</label>
					{failed ? (
						<p role="alert">
							Upload failed. Try a JPEG, PNG or WebP up to 5 MB.{" "}
							<button id="skip-cover" type="submit">
								Save without new photo
							</button>
						</p>
					) : null}
					<div className="actions">
						<button onClick={close} type="button">
							Cancel
						</button>
						<button className="primary" type="submit">
							{actionLabel}
						</button>
					</div>
				</fieldset>
				{busy ? <p role="status">Saving photo…</p> : null}
			</form>
		</dialog>
	);
};

export const GoalBoard = ({
	store,
	open,
	add,
	collapse,
}: {
	store: Store;
	open: (id: string) => void;
	add: () => void;
	collapse: () => void;
}) => {
	const [all, setAll] = useState(false);
	const [status, setStatus] = useState("");
	const { boardCollapsed, goals } = store;
	const visible = all
		? goals.filter((g) => !status || g.status === status)
		: goals.filter((g) => g.status === "active").slice(0, 3);
	return (
		<section className="goal-board">
			<div className="board-head">
				<h2>Goal Board</h2>
				<button aria-label="New goal" onClick={add} type="button">
					<Plus size={19} />
				</button>
				<button
					onClick={() => {
						setAll(!all);
						if (boardCollapsed) {
							collapse();
						}
					}}
					type="button"
				>
					{all ? "Show less" : "View all"}
				</button>
				<button
					aria-expanded={!boardCollapsed}
					aria-label={boardCollapsed ? "Expand board" : "Collapse board"}
					onClick={collapse}
					type="button"
				>
					{boardCollapsed ? <ChevronDown /> : <ChevronUp />}
				</button>
			</div>
			{boardCollapsed ? null : (
				<>
					{all ? (
						<select
							aria-label="Goal status"
							onChange={(e) => setStatus(e.target.value)}
							value={status}
						>
							<option value="">All goals</option>
							{["active", "paused", "achieved", "changed", "released"].map(
								(v) => (
									<option key={v} value={v}>
										{v}
									</option>
								)
							)}
						</select>
					) : null}
					<div className={all ? "covers expanded" : "covers"}>
						{visible.map((g) => (
							<button key={g.id} onClick={() => open(g.id)} type="button">
								<Cover goal={g} />
								<strong>{g.title}</strong>
								<small>
									{g.milestones.length} milestones{" "}
									{Boolean(g.deadline) && ` · ${g.deadline}`}
								</small>
							</button>
						))}
					</div>
					{visible.length ? null : (
						<button className="add-goal" onClick={add} type="button">
							＋ Add a goal
						</button>
					)}
				</>
			)}
		</section>
	);
};
