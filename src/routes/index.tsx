import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
	monday,
	offsetDay,
	reorder,
	reschedule,
	summarize,
	toggleDone,
} from "../checklist";
import { Agenda, PlanActions, useToday } from "../components/agenda";
import { Auth } from "../components/auth";
import { QuickAdd, TaskList } from "../components/checklist";
import { Landing } from "../components/landing";
import { ProgressTracker } from "../components/ui/progress-tracker";
import "../styles.css";
import type { Goal, Milestone, Store, Task } from "../planner";
import { initial, migrate } from "../planner";
import { getAccount, getDocument, logout, saveDocument } from "../server/data";

const uid = () => crypto.randomUUID();
const youtubeVideoId = /^[a-zA-Z0-9_-]{11}$/u;
const youtubeId = (url: string) => {
	try {
		const u = new URL(url);
		if (!(u.protocol === "https:" || u.protocol === "http:")) {
			return "";
		}
		const hostname = u.hostname.toLowerCase();
		const host = hostname.startsWith("www.") ? hostname.slice(4) : hostname;
		let id = "";
		if (host === "youtu.be") {
			id = u.pathname.split("/")[1] || "";
		} else if (host === "youtube.com" || host.endsWith(".youtube.com")) {
			id = u.searchParams.get("v") || "";
			if (
				!id &&
				["shorts", "live", "embed"].includes(u.pathname.split("/")[1])
			) {
				id = u.pathname.split("/")[2] || "";
			}
		}
		return youtubeVideoId.test(id) ? id : "";
	} catch {
		return "";
	}
};
const milestoneStatus = (milestone: Milestone) => {
	if (
		milestone.steps.length > 0 &&
		milestone.steps.every((step) => step.done)
	) {
		return "Practiced";
	}
	if (milestone.steps.some((step) => step.done)) {
		return "Learning";
	}
	return "Not started";
};

export const Route = createFileRoute("/")({
	component: App,
	validateSearch: (search): { auth?: "login" | "register" } => {
		if (search.auth === "login" || search.auth === "register") {
			return { auth: search.auth };
		}
		return {};
	},
});

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: this top-level screen coordinates the workspace views
function App() {
	const { auth } = Route.useSearch();
	const navigate = Route.useNavigate();
	const [store, setStore] = useState<Store>(initial);
	const [ready, setReady] = useState(false);
	const [view, setView] = useState<"today" | "goals" | "review">("today");
	const [activeGoal, setActiveGoal] = useState("");
	const [activeTask, setActiveTask] = useState("");
	const [dialog, setDialog] = useState<"goal" | "task" | null>(null);
	const [theme, setTheme] = useState("light");
	const [notice, setNotice] = useState("");
	const [account, setAccount] = useState<{ id: string; email: string } | null>(
		null
	);
	const [loading, setLoading] = useState(true);
	const flush = useRef<(() => void) | null>(null);
	const saved = useRef("");
	const [saveError, setSaveError] = useState(false);
	const version = useRef(0);
	const saving = useRef<Promise<void>>(Promise.resolve());
	const player = useRef<{
		getCurrentTime: () => number;
		destroy: () => void;
	} | null>(null);
	const task = store.tasks.find((t) => t.id === activeTask);
	const goal = store.goals.find((g) => g.id === (task?.goalId ?? activeGoal));
	const today = useToday(store.timeZone);
	const [chosen, setChosen] = useState<string | null>(null);
	const selected = chosen ?? today;
	const select = (value: string) => setChosen(value === today ? null : value);
	const immediate = useRef<boolean>(false);
	const move = (ids: string[], date?: string) => {
		immediate.current = true;
		setStore((current) => ({
			...current,
			tasks: reschedule(current.tasks, ids, date),
		}));
	};
	const sort = (item: Task, direction: number) =>
		setStore((current) => ({
			...current,
			tasks: reorder(current.tasks, item, direction),
		}));

	useEffect(() => {
		if (localStorage.getItem("do-it-theme") === "dark") {
			setTheme("dark");
		}
		getAccount()
			.then(async (user) => {
				if (user) {
					const row = await getDocument();
					if (row) {
						version.current = row.version;
						const source = JSON.parse(row.document);
						const loaded = migrate(source);
						saved.current = source.schemaVersion ? JSON.stringify(loaded) : "";
						setSaveError(false);
						setStore(loaded);
						setAccount(user);
						setReady(true);
					}
				}
			})
			.catch((error) => setNotice(error.message))
			.finally(() => setLoading(false));
	}, []);
	useEffect(() => {
		if (!(ready && account)) {
			return;
		}
		const value = JSON.stringify(store);

		const warn = (event: BeforeUnloadEvent) => {
			if (saved.current !== value) {
				event.preventDefault();
				event.returnValue = true;
			}
		};
		window.addEventListener("beforeunload", warn);
		const enqueue = () => {
			saving.current = saving.current
				.then(async () => {
					if (value === saved.current) {
						setSaveError(false);
						return;
					}
					version.current = await saveDocument({
						data: {
							accountId: account.id,
							document: value,
							version: version.current,
						},
					});
					saved.current = value;
					setSaveError(false);
				})
				.catch(() => setSaveError(true));
		};
		let timer: number | undefined;
		if (immediate.current) {
			immediate.current = false;
			enqueue();
		} else {
			timer = window.setTimeout(enqueue, 600);
		}
		flush.current = () => {
			window.clearTimeout(timer);
			enqueue();
		};
		return () => {
			window.removeEventListener("beforeunload", warn);
			window.clearTimeout(timer);
			flush.current = null;
		};
	}, [store, ready, account]);
	useEffect(() => {
		if (ready) {
			localStorage.setItem("do-it-theme", theme);
		}
	}, [theme, ready]);
	const editGoal = (id: string, fn: (goal: Goal) => Goal) =>
		setStore((s) => ({
			...s,
			goals: s.goals.map((g) => (g.id === id ? fn(g) : g)),
		}));
	const editTask = (id: string, fn: (task: Task) => Task) =>
		setStore((s) => ({
			...s,
			tasks: s.tasks.map((t) => (t.id === id ? fn(t) : t)),
		}));
	const complete = (item: Task) => {
		immediate.current = true;
		const now = new Date();
		editTask(item.id, (current) => toggleDone(current, now));
		setNotice("");
	};

	const visible = store.tasks.filter((item) => item.goalId === activeGoal);
	const videoGoalId = goal?.id;
	const videoUrl = goal?.youtube;
	const initialVideoPosition = videoGoalId
		? store.positions[videoGoalId] || 0
		: 0;
	// The saved position is read only when a new player mounts; updates must not restart playback.
	// biome-ignore lint/correctness/useExhaustiveDependencies: playback position updates must not remount the player
	useEffect(() => {
		if (!(activeTask && videoGoalId && videoUrl && youtubeId(videoUrl))) {
			return;
		}
		let closed = false;
		let timer: ReturnType<typeof setInterval> | undefined;
		if (!document.querySelector("#yt-api")) {
			const script = document.createElement("script");
			script.id = "yt-api";
			script.src = "https://www.youtube.com/iframe_api";
			document.body.appendChild(script);
		}
		const mount = () => {
			if (closed) {
				return;
			}
			const { YT } = window as typeof window & {
				YT?: {
					Player: new (
						id: string,
						options: object
					) => { getCurrentTime: () => number; destroy: () => void };
				};
			};
			if (!YT?.Player) {
				window.setTimeout(mount, 200);
				return;
			}
			player.current = new YT.Player("video-player", {
				videoId: youtubeId(videoUrl),
				playerVars: { start: Math.floor(initialVideoPosition) },
			});
			timer = setInterval(() => {
				try {
					const seconds = Math.floor(player.current?.getCurrentTime() || 0);
					if (seconds > 0) {
						setStore((s) => ({
							...s,
							positions: { ...s.positions, [videoGoalId]: seconds },
						}));
					}
				} catch {
					setNotice("Video progress could not be read.");
				}
			}, 3000);
		};
		mount();
		return () => {
			closed = true;
			if (timer) {
				clearInterval(timer);
			}
			try {
				player.current?.destroy();
			} catch {
				player.current = null;
			}
			player.current = null;
		};
	}, [activeTask, videoGoalId, videoUrl]);

	const start = monday(today);
	const end = offsetDay(start, 6);
	const weekly = summarize(store.tasks, store.timeZone, start, end);
	const quickDate = { goals: "", review: today, today: selected }[view];
	if (loading) {
		return (
			<div className="app light">
				<div className="auth-loading">Opening Do-it…</div>
			</div>
		);
	}
	if (!account) {
		if (!auth) {
			return <Landing />;
		}
		return (
			<Auth
				mode={auth}
				onSuccess={async (user) => {
					const row = await getDocument();
					if (row) {
						version.current = row.version;
						const source = JSON.parse(row.document);
						const loaded = migrate(source);
						saved.current = source.schemaVersion ? JSON.stringify(loaded) : "";
						setSaveError(false);
						setStore(loaded);
						setAccount(user);
						setReady(true);
						await navigate({ search: {}, replace: true });
					}
				}}
			/>
		);
	}
	return (
		<div className={`app ${theme}`}>
			<aside className="sidebar">
				<div className="brand">
					<span className="brand-icon">✓</span>do-it
					<span className="brand-accent">.</span>
				</div>
				<div className="nav-caption">WORKSPACE</div>
				{(
					[
						["today", "◉", "Today"],

						["review", "◫", "Weekly review"],
					] as const
				).map(([key, icon, text]) => (
					<button
						className={`nav ${view === key ? "selected" : ""}`}
						key={key}
						onClick={() => {
							setView(key);
							setChosen(null);
							setActiveTask("");
						}}
						type="button"
					>
						<span>{icon}</span>
						{text}
					</button>
				))}
				<div className="nav-caption goals-caption">
					GOALS{" "}
					<button
						aria-label="Add goal"
						onClick={() => setDialog("goal")}
						type="button"
					>
						＋
					</button>
				</div>
				{store.goals.map((g) => (
					<button
						className={`nav ${view === "goals" && activeGoal === g.id ? "selected" : ""}`}
						key={g.id}
						onClick={() => {
							setActiveGoal(g.id);
							setView("goals");
							setActiveTask("");
						}}
						type="button"
					>
						<span className="nav-dot" />
						{g.title}
					</button>
				))}
				<div className="sidebar-foot">
					<small>{account.email}</small>
					<button
						onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
						type="button"
					>
						{theme === "dark" ? "☼  Light mode" : "☾  Dark mode"}
					</button>
					<button
						onClick={async () => {
							flush.current?.();
							await saving.current;
							if (saved.current !== JSON.stringify(store)) {
								return;
							}
							await logout();
							setAccount(null);
							setView("today");
							setChosen(null);
							setActiveGoal("");
							setReady(false);
							setStore(initial);
						}}
						type="button"
					>
						Sign out
					</button>
				</div>
			</aside>
			<main className="main">
				{Boolean(saveError) && (
					<p role="alert">
						Save failed. Download your changes before reloading.{" "}
						<button onClick={() => flush.current?.()} type="button">
							Retry save
						</button>{" "}
						<a
							download="do-it-changes.json"
							href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(store))}`}
						>
							Download changes
						</a>
					</p>
				)}
				<header className="topbar">
					<span>PERSONAL LEARNING SPACE</span>
					<div>
						<span>
							{new Date().toLocaleDateString("en-US", {
								timeZone: store.timeZone,
								weekday: "short",
								month: "short",
								day: "numeric",
							})}
						</span>
						<button
							className="primary"
							onClick={() => setDialog("task")}
							type="button"
						>
							＋ Add task
						</button>
					</div>
				</header>
				<div className="content">
					{view === "today" && (
						<>
							<Heading
								eyebrow="YOUR FOCUS, ONE DAY AT A TIME"
								subtitle={
									selected
										? "Choose a day to plan your tasks."
										: "Tasks without a planned date."
								}
								title={selected === today ? "Today" : selected || "Inbox"}
							/>
							<Agenda
								complete={complete}
								move={move}
								open={setActiveTask}
								select={select}
								selected={selected}
								sort={sort}
								store={store}
								today={today}
							/>
						</>
					)}
					{view === "goals" &&
						(goal ? (
							<>
								<Heading
									eyebrow={`${goal.horizon.toUpperCase()} GOAL · DUE ${goal.deadline || "WHEN READY"}`}
									subtitle={
										goal.output || "Describe the learning output you will make."
									}
									title={goal.title}
								/>
								<div className="stat-strip">
									<div>
										<small>GOAL STATUS</small>
										<strong>
											{goal.verified ? "Achieved" : "In progress"}
										</strong>
									</div>
									<div>
										<small>MILESTONES</small>
										<strong>
											{
												goal.milestones.filter(
													(m) =>
														m.steps.length > 0 && m.steps.every((s) => s.done)
												).length
											}{" "}
											/ {goal.milestones.length}
										</strong>
									</div>
									<div>
										<small>LEARNING OUTPUT</small>
										<strong>
											{goal.verified ? "Verified" : "Not verified"}
										</strong>
									</div>
								</div>
								<label className="verify">
									<input
										checked={goal.verified}
										onChange={() =>
											editGoal(goal.id, (g) => ({
												...g,
												verified: !g.verified,
												status: g.verified ? "active" : "achieved",
											}))
										}
										type="checkbox"
									/>{" "}
									I made the learning output and verified it myself
								</label>
								<GoalVideoEditor
									key={goal.id}
									onSave={(youtube) =>
										editGoal(goal.id, (current) => ({ ...current, youtube }))
									}
									url={goal.youtube}
								/>
								<Section title="Milestones & steps" />
								{goal.milestones.map((m) => (
									<div className="milestone" key={m.id}>
										<div className="milestone-head">
											<strong>{m.title}</strong>
											<span>{milestoneStatus(m)}</span>
										</div>
										{m.steps.length > 0 && (
											<ProgressTracker
												key={m.steps
													.map((step) => `${step.id}:${step.done}`)
													.join("|")}
												onChange={(steps) =>
													editGoal(goal.id, (g) => ({
														...g,
														milestones: g.milestones.map((item) =>
															item.id === m.id
																? {
																		...item,
																		steps: item.steps.map((s) => ({
																			...s,
																			done:
																				steps.find((step) => step.id === s.id)
																					?.done ?? s.done,
																		})),
																	}
																: item
														),
													}))
												}
												steps={m.steps.map((step) => ({
													id: step.id,
													label: step.text,
													done: step.done,
												}))}
												title="Checklist progress"
											/>
										)}
										<Inline
											add={(text) =>
												editGoal(goal.id, (g) => ({
													...g,
													milestones: g.milestones.map((item) =>
														item.id === m.id
															? {
																	...item,
																	steps: [
																		...item.steps,
																		{ id: uid(), text, done: false },
																	],
																}
															: item
													),
												}))
											}
											placeholder="Add a checklist step"
										/>
									</div>
								))}
								<Inline
									add={(title) =>
										editGoal(goal.id, (g) => ({
											...g,
											milestones: [
												...g.milestones,
												{ id: uid(), title, steps: [] },
											],
										}))
									}
									placeholder="Add a milestone"
								/>
								<Section
									detail={`${visible.length} tasks`}
									title="Linked tasks"
								/>
								<TaskList
									complete={complete}
									goals={store.goals}
									open={setActiveTask}
									tasks={visible}
								/>
							</>
						) : (
							<Empty
								action="Create goal"
								click={() => setDialog("goal")}
								text="Set a direction for your learning."
							/>
						))}
					{view === "review" && (
						<>
							<Heading
								eyebrow={`MONDAY TO SUNDAY · ${start} — ${end}`}
								subtitle="Notice what moved, then choose what matters next."
								title="Weekly review"
							/>
							<div className="stat-strip review-stats">
								<div>
									<strong>
										{weekly.finished}/{weekly.planned.length}
									</strong>
									<small>Planned tasks done</small>
								</div>
								<div>
									<strong>{weekly.completed.length}</strong>
									<small>Tasks completed</small>
								</div>
								<div>
									<strong>
										{store.goals.filter((g) => g.verified).length}
									</strong>
									<small>Outputs verified</small>
								</div>
							</div>
							<Section title="Your reflection" />
							<textarea
								className="big-input"
								onChange={(e) =>
									setStore((s) => ({
										...s,
										reviews: { ...s.reviews, [start]: e.target.value },
									}))
								}
								placeholder="What did you learn? What was difficult? What will you do next week?"
								value={store.reviews[start] || ""}
							/>
							<small className="muted">
								Saved automatically to your account.
							</small>
						</>
					)}
				</div>
			</main>
			{task && (
				<div className="overlay">
					<section className="drawer">
						<div className="drawer-head">
							<small>TASK DETAILS</small>
							<button
								aria-label="Close"
								onClick={() => setActiveTask("")}
								type="button"
							>
								×
							</button>
						</div>
						<div className="drawer-title">
							<input
								aria-label={task.title}
								checked={task.done}
								className="task-toggle"
								onChange={() => complete(task)}
								type="checkbox"
							/>
							<h2>{task.title}</h2>
						</div>
						<p>{task.description}</p>
						<p className="muted">{task.plannedDate || "No date"}</p>
						{task.done ? null : (
							<PlanActions
								apply={(date) => {
									move([task.id], date);
									setActiveTask("");
								}}
								later="No date"
								today={today}
							/>
						)}
						<div className="muted">{goal?.title || "Personal task"}</div>
						{notice ? <p className="notice">{notice}</p> : null}
						{goal && youtubeId(goal.youtube) && (
							<>
								<Section title="Watch goal video" />
								<div className="video">
									<div id="video-player" />
								</div>
								<div className="video-footer">
									<span>
										Resume near{" "}
										{Math.floor((store.positions[goal.id] || 0) / 60)}:
										{String((store.positions[goal.id] || 0) % 60).padStart(
											2,
											"0"
										)}
									</span>
									<a
										href={goal.youtube}
										rel="noopener noreferrer"
										target="_blank"
									>
										Open on YouTube ↗
									</a>
								</div>
								<small className="muted">
									Watching does not complete the task or goal.
								</small>
							</>
						)}
						{task.sessions.length > 0 ? (
							<>
								<Section title="Past schedule" />
								{task.sessions.map((session) => (
									<div className="session" key={session.id}>
										{session.date} · {session.start}–{session.end}
										{session.end <= session.start ? " (+1 day)" : ""}
									</div>
								))}
							</>
						) : null}
						<details
							className="completed"
							key={task.id}
							open={Boolean(task.reflection)}
						>
							<summary>
								{task.reflection ? "Reflection" : "Add reflection"}
							</summary>
							<textarea
								aria-label="Reflection"
								className="big-input"
								onChange={(e) =>
									editTask(task.id, (t) => ({
										...t,
										reflection: e.target.value,
									}))
								}
								placeholder="What did you understand, try, or get stuck on?"
								value={task.reflection}
							/>
						</details>
					</section>
				</div>
			)}
			{dialog === "goal" && (
				<GoalDialog
					close={() => setDialog(null)}
					create={(g) => {
						setStore((s) => ({ ...s, goals: [...s.goals, g] }));
						setActiveGoal(g.id);
						setView("goals");
						setDialog(null);
					}}
				/>
			)}
			{dialog === "task" && (
				<QuickAdd
					close={() => setDialog(null)}
					create={(t) => {
						immediate.current = true;
						setStore((s) => ({
							...s,
							tasks: [
								...s.tasks,
								{
									...t,
									order: s.tasks.reduce(
										(max, item) => Math.max(max, item.order + 1),
										0
									),
								},
							],
						}));
						setDialog(null);
					}}
					date={quickDate}
					goalId={view === "goals" ? activeGoal : ""}
					goals={store.goals}
				/>
			)}
		</div>
	);
}

function Heading({
	eyebrow,
	title,
	subtitle,
}: {
	eyebrow: string;
	title: string;
	subtitle: string;
}) {
	return (
		<div className="heading">
			<small>{eyebrow}</small>
			<h1>
				{title}
				<span>.</span>
			</h1>
			<p>{subtitle}</p>
		</div>
	);
}
function Section({ title, detail }: { title: string; detail?: string }) {
	return (
		<div className="section-title">
			<h2>{title}</h2>
			<span>{detail}</span>
		</div>
	);
}
function Empty({
	text,
	action,
	click,
}: {
	text: string;
	action: string;
	click: () => void;
}) {
	return (
		<div className="empty">
			<div>✳</div>
			<h3>A clear space to begin</h3>
			<p>{text}</p>
			<button onClick={click} type="button">
				＋ {action}
			</button>
		</div>
	);
}
const GoalVideoEditor = ({
	url,
	onSave,
}: {
	url: string;
	onSave: (url: string) => void;
}) => {
	const [value, setValue] = useState(url);
	const [error, setError] = useState("");
	return (
		<section className="goal-video-editor">
			<Section title="YouTube video" />
			<p className="muted">
				Paste a video link once. Every task linked to this goal resumes from the
				last saved position.
			</p>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					const next = value.trim();
					if (next && !youtubeId(next)) {
						setError("Enter a valid YouTube video link.");
						return;
					}
					setError("");
					onSave(next);
				}}
			>
				<label htmlFor="goal-youtube-url">Video URL</label>
				<div className="goal-video-fields">
					<input
						id="goal-youtube-url"
						onChange={(event) => {
							setValue(event.target.value);
							setError("");
						}}
						placeholder="https://www.youtube.com/watch?v=..."
						type="url"
						value={value}
					/>
					<button className="primary" type="submit">
						Save video
					</button>
				</div>
				{Boolean(error) && <small className="notice">{error}</small>}
			</form>
			{Boolean(url) && (
				<p className="muted">
					Open a linked task in Today or Next 7 Days to watch, or{" "}
					<a href={url} rel="noopener noreferrer" target="_blank">
						open on YouTube ↗
					</a>
					.
				</p>
			)}
		</section>
	);
};

function Inline({
	placeholder,
	add,
}: {
	placeholder: string;
	add: (value: string) => void;
}) {
	const [value, setValue] = useState("");
	return (
		<form
			className="inline"
			onSubmit={(e) => {
				e.preventDefault();
				if (value.trim()) {
					add(value.trim());
					setValue("");
				}
			}}
		>
			<span>＋</span>
			<input
				aria-label={placeholder}
				onChange={(e) => setValue(e.target.value)}
				placeholder={placeholder}
				value={value}
			/>
		</form>
	);
}
function GoalDialog({
	close,
	create,
}: {
	close: () => void;
	create: (g: Goal) => void;
}) {
	const [title, setTitle] = useState("");
	const [horizon, setHorizon] = useState("weekly");
	const [deadline, setDeadline] = useState("");
	const [output, setOutput] = useState("");
	const [youtube, setYoutube] = useState("");
	const [videoError, setVideoError] = useState("");
	return (
		<div className="modal-layer">
			<form
				className="modal"
				onSubmit={(e) => {
					e.preventDefault();
					if (youtube.trim() && !youtubeId(youtube.trim())) {
						setVideoError("Enter a valid YouTube video link.");
						return;
					}
					create({
						id: uid(),
						title: title.trim(),
						horizon,
						deadline,
						output,
						youtube: youtube.trim(),
						verified: false,
						status: "active",
						why: "",
						milestones: [],
					});
				}}
			>
				<div className="modal-top">
					<small>NEW LEARNING GOAL</small>
					<button onClick={close} type="button">
						×
					</button>
				</div>
				<h2>What are you working toward?</h2>
				<label>
					Goal name
					<input
						autoFocus
						onChange={(e) => setTitle(e.target.value)}
						placeholder="Build a simple Rust CLI"
						required
						value={title}
					/>
				</label>
				<div className="grid">
					<label>
						Time horizon
						<select
							onChange={(e) => setHorizon(e.target.value)}
							value={horizon}
						>
							<option value="weekly">Weekly</option>
							<option value="monthly">Monthly</option>
							<option value="yearly">Yearly</option>
							<option value="custom">Custom</option>
						</select>
					</label>
					<label>
						Goal deadline
						<input
							onChange={(e) => setDeadline(e.target.value)}
							type="date"
							value={deadline}
						/>
					</label>
				</div>
				<label>
					Learning output
					<textarea
						onChange={(e) => setOutput(e.target.value)}
						placeholder="What will you make or demonstrate?"
						value={output}
					/>
				</label>
				<label>
					YouTube video (optional)
					<input
						onChange={(e) => {
							setYoutube(e.target.value);
							setVideoError("");
						}}
						placeholder="https://www.youtube.com/watch?v=..."
						type="url"
						value={youtube}
					/>
					{Boolean(videoError) && (
						<small className="notice">{videoError}</small>
					)}
				</label>
				<div className="actions">
					<button onClick={close} type="button">
						Cancel
					</button>
					<button className="primary" type="submit">
						Create goal
					</button>
				</div>
			</form>
		</div>
	);
}
