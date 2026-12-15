import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ProgressTracker } from "../components/ui/progress-tracker";
import "../styles.css";
import {
	getAccount,
	getDocument,
	login,
	logout,
	register,
	saveDocument,
} from "../server/data";

interface Step {
	done: boolean;
	id: string;
	text: string;
}
interface Milestone {
	id: string;
	steps: Step[];
	title: string;
}
interface Goal {
	deadline: string;
	horizon: string;
	id: string;
	milestones: Milestone[];
	output: string;
	title: string;
	verified: boolean;
	youtube: string;
}
interface Session {
	date: string;
	end: string;
	id: string;
	start: string;
}
interface Task {
	description: string;
	done: boolean;
	goalId: string;
	id: string;
	milestoneId: string;
	reflection: string;
	sessions: Session[];
	title: string;
}
interface Store {
	goals: Goal[];
	positions: Record<string, number>;
	reviews: Record<string, string>;
	tasks: Task[];
}
const initial: Store = { goals: [], tasks: [], reviews: {}, positions: {} };
const uid = () => crypto.randomUUID();
const day = (date = new Date()) =>
	`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const shift = (date: Date, n: number) => {
	const result = new Date(date);
	result.setDate(result.getDate() + n);
	return result;
};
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
const week = () => day(shift(new Date(), -((new Date().getDay() + 6) % 7)));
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

export const Route = createFileRoute("/")({ component: App });

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: this top-level screen coordinates the four product views
function App() {
	const [store, setStore] = useState<Store>(initial);
	const [ready, setReady] = useState(false);
	const [view, setView] = useState<"today" | "upcoming" | "goals" | "review">(
		"today"
	);
	const [activeGoal, setActiveGoal] = useState("");
	const [activeTask, setActiveTask] = useState("");
	const [dialog, setDialog] = useState<"goal" | "task" | null>(null);
	const [theme, setTheme] = useState("dark");
	const [notice, setNotice] = useState("");
	const [account, setAccount] = useState<{ id: string; email: string } | null>(
		null
	);
	const [loading, setLoading] = useState(true);
	const version = useRef(0);
	const saving = useRef<Promise<void>>(Promise.resolve());
	const player = useRef<{
		getCurrentTime: () => number;
		destroy: () => void;
	} | null>(null);
	const task = store.tasks.find((t) => t.id === activeTask);
	const goal = store.goals.find((g) => g.id === (task?.goalId || activeGoal));
	const today = day();

	useEffect(() => {
		setTheme(localStorage.getItem("do-it-theme") || "dark");
		getAccount()
			.then(async (user) => {
				if (user) {
					const row = await getDocument();
					if (row) {
						version.current = row.version;
						setStore(JSON.parse(row.document));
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
		const timer = window.setTimeout(() => {
			saving.current = saving.current
				.then(async () => {
					version.current = await saveDocument({
						data: { document: value, version: version.current },
					});
				})
				.catch((error) => setNotice(error.message));
		}, 600);
		return () => window.clearTimeout(timer);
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
	const complete = (t: Task) => {
		if (!(t.done || t.reflection.trim())) {
			setActiveTask(t.id);
			setNotice("Write a reflection before completing this task.");
			return;
		}
		editTask(t.id, (item) => ({ ...item, done: !item.done }));
		setNotice("");
	};
	const visible = useMemo(
		() =>
			store.tasks
				.filter((t) => {
					if (view === "goals") {
						return t.goalId === activeGoal;
					}
					if (view === "today") {
						return t.sessions.some((s) => s.date === today);
					}
					if (view === "upcoming") {
						return t.sessions.some(
							(s) => s.date >= today && s.date <= day(shift(new Date(), 6))
						);
					}
					return false;
				})
				.sort((a, b) => {
					const first = (t: Task) =>
						[...t.sessions].sort((x, y) =>
							`${x.date}${x.start}`.localeCompare(`${y.date}${y.start}`)
						)[0];
					const firstSession = first(a);
					const secondSession = first(b);
					return `${firstSession?.date || ""}${firstSession?.start || ""}`.localeCompare(
						`${secondSession?.date || ""}${secondSession?.start || ""}`
					);
				}),
		[store.tasks, view, activeGoal, today]
	);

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

	const start = week();
	const end = day(shift(new Date(`${start}T12:00:00`), 6));
	const sessions = store.tasks.flatMap((t) =>
		t.sessions
			.filter((s) => s.date >= start && s.date <= end)
			.map((s) => ({ t, s }))
	);
	if (loading) {
		return (
			<div className={`app ${theme}`}>
				<div className="auth-loading">Opening Do-it…</div>
			</div>
		);
	}
	if (!account) {
		return (
			<Auth
				onSuccess={async (user) => {
					const row = await getDocument();
					if (row) {
						version.current = row.version;
						setStore(JSON.parse(row.document));
						setAccount(user);
						setReady(true);
					}
				}}
				setTheme={setTheme}
				theme={theme}
			/>
		);
	}
	return (
		<div className={`app ${theme}`}>
			<aside className="sidebar">
				<div className="brand">
					<span className="brand-icon">✓</span>do-it
					<span className="coral">.</span>
				</div>
				<div className="nav-caption">WORKSPACE</div>
				{(
					[
						["today", "◉", "Today"],
						["upcoming", "▦", "Next 7 days"],
						["review", "◫", "Weekly review"],
					] as const
				).map(([key, icon, text]) => (
					<button
						className={`nav ${view === key ? "selected" : ""}`}
						key={key}
						onClick={() => {
							setView(key);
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
							await logout();
							setAccount(null);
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
				<header className="topbar">
					<span>PERSONAL LEARNING SPACE</span>
					<div>
						<span>
							{new Date().toLocaleDateString("en-US", {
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
								subtitle="Small sessions. Real progress."
								title="Today"
							/>
							<Section
								detail={`${visible.flatMap((item) => item.sessions.filter((session) => session.date === today)).length} sessions`}
								title="Timeline"
							/>
							<TaskList
								add={() => setDialog("task")}
								complete={complete}
								date={today}
								goals={store.goals}
								open={setActiveTask}
								tasks={visible}
							/>
						</>
					)}
					{view === "upcoming" && (
						<>
							<Heading
								eyebrow="THE WEEK AHEAD"
								subtitle="Plan the next step, not the entire journey."
								title="Next 7 days"
							/>
							{Array.from({ length: 7 }, (_, i) => {
								const date = day(shift(new Date(), i));
								const items = visible.filter((t) =>
									t.sessions.some((s) => s.date === date)
								);
								return (
									<div className="day-block" key={date}>
										<Section
											detail={`${items.flatMap((item) => item.sessions.filter((session) => session.date === date)).length} sessions`}
											title={
												i
													? new Date(`${date}T12:00:00`).toLocaleDateString(
															"en-US",
															{
																weekday: "long",
																month: "short",
																day: "numeric",
															}
														)
													: "Today"
											}
										/>
										<TaskList
											add={() => setDialog("task")}
											compact
											complete={complete}
											date={date}
											goals={store.goals}
											open={setActiveTask}
											tasks={items}
										/>
									</div>
								);
							})}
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
									add={() => setDialog("task")}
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
									<strong>{sessions.length}</strong>
									<small>Sessions planned</small>
								</div>
								<div>
									<strong>
										{
											new Set(
												sessions.filter(({ t }) => t.done).map(({ t }) => t.id)
											).size
										}
									</strong>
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
							<button
								className="check"
								onClick={() => complete(task)}
								type="button"
							>
								{task.done ? "✓" : ""}
							</button>
							<h2>{task.title}</h2>
						</div>
						<p>{task.description}</p>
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
						<Section title="Study sessions" />
						{task.sessions.map((s) => (
							<div className="session" key={s.id}>
								{s.date} · {s.start}–{s.end}
								{s.end <= s.start ? " (+1 day)" : ""}
								<button
									onClick={() =>
										editTask(task.id, (t) => ({
											...t,
											sessions: t.sessions.filter((item) => item.id !== s.id),
										}))
									}
									type="button"
								>
									×
								</button>
							</div>
						))}
						<SessionAdd
							add={(session) =>
								editTask(task.id, (t) => ({
									...t,
									sessions: [...t.sessions, session],
								}))
							}
						/>
						<Section title="Reflection" />
						<textarea
							className="big-input"
							onChange={(e) =>
								editTask(task.id, (t) => ({ ...t, reflection: e.target.value }))
							}
							placeholder="What did you understand, try, or get stuck on?"
							value={task.reflection}
						/>
						<small className="muted">
							Required before completing the task.
						</small>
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
				<TaskDialog
					close={() => setDialog(null)}
					create={(t) => {
						setStore((s) => ({ ...s, tasks: [...s.tasks, t] }));
						setDialog(null);
					}}
					goals={store.goals}
					selected={activeGoal}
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
function TaskList({
	tasks,
	goals,
	date,
	open,
	complete,
	add,
	compact = false,
}: {
	tasks: Task[];
	goals: Goal[];
	date?: string;
	open: (id: string) => void;
	complete: (task: Task) => void;
	add: () => void;
	compact?: boolean;
}) {
	const entries = date
		? tasks.flatMap((task) =>
				task.sessions
					.filter((session) => session.date === date)
					.map((session) => ({ task, session }))
			)
		: tasks.map((task) => ({ task, session: task.sessions[0] }));
	entries.sort((left, right) =>
		(left.session?.start || "").localeCompare(right.session?.start || "")
	);
	return (
		<div className="tasks">
			{entries.map(({ task: t, session }) => (
				<div
					className={`task ${t.done ? "done" : ""}`}
					key={session?.id || t.id}
				>
					<button
						aria-label={`Complete ${t.title}`}
						className="check"
						onClick={() => complete(t)}
						type="button"
					>
						{t.done ? "✓" : ""}
					</button>
					<button
						className="task-name"
						onClick={() => open(t.id)}
						type="button"
					>
						<strong>{t.title}</strong>
						<small>
							{t.description ||
								goals.find((g) => g.id === t.goalId)?.title ||
								"Personal task"}
						</small>
						{goals.some(
							(g) => g.id === t.goalId && Boolean(youtubeId(g.youtube))
						) && <span className="video-tag">▶ Watch video</span>}
					</button>
					<time>
						{session
							? `${session.start}–${session.end}${session.end <= session.start ? " (+1 day)" : ""}`
							: "Unscheduled"}
					</time>
				</div>
			))}
			{entries.length === 0 &&
				(compact ? (
					<div className="quiet">No sessions planned</div>
				) : (
					<Empty
						action="Add task"
						click={add}
						text="Schedule a learning task and it will appear here."
					/>
				))}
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
function SessionAdd({ add }: { add: (session: Session) => void }) {
	const [date, setDate] = useState(day());
	const [start, setStart] = useState("09:00");
	const [end, setEnd] = useState("10:00");
	return (
		<form
			className="session-add"
			onSubmit={(e) => {
				e.preventDefault();
				add({ id: uid(), date, start, end });
			}}
		>
			<input
				aria-label="Session date"
				onChange={(e) => setDate(e.target.value)}
				type="date"
				value={date}
			/>
			<input
				aria-label="Start time"
				onChange={(e) => setStart(e.target.value)}
				type="time"
				value={start}
			/>
			<input
				aria-label="End time"
				onChange={(e) => setEnd(e.target.value)}
				type="time"
				value={end}
			/>
			<button aria-label="Add session" type="submit">
				＋
			</button>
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
function TaskDialog({
	goals,
	selected,
	close,
	create,
}: {
	goals: Goal[];
	selected: string;
	close: () => void;
	create: (t: Task) => void;
}) {
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [goalId, setGoalId] = useState(selected || "");
	const [milestoneId, setMilestoneId] = useState("");
	const [date, setDate] = useState(day());
	const [start, setStart] = useState("09:00");
	const [end, setEnd] = useState("10:00");
	const goal = goals.find((g) => g.id === goalId);
	return (
		<div className="modal-layer">
			<form
				className="modal"
				onSubmit={(e) => {
					e.preventDefault();
					create({
						id: uid(),
						title: title.trim(),
						description,
						goalId,
						milestoneId,
						reflection: "",
						done: false,
						sessions: [{ id: uid(), date, start, end }],
					});
				}}
			>
				<div className="modal-top">
					<small>NEW LEARNING TASK</small>
					<button onClick={close} type="button">
						×
					</button>
				</div>
				<h2>Plan your next session.</h2>
				<label>
					Task name
					<input
						autoFocus
						onChange={(e) => setTitle(e.target.value)}
						placeholder="Learn Rust ownership"
						required
						value={title}
					/>
				</label>
				<label>
					What will you do?
					<textarea
						onChange={(e) => setDescription(e.target.value)}
						placeholder="Give this session a specific focus"
						value={description}
					/>
				</label>
				<div className="grid">
					<label>
						Goal
						<select
							onChange={(e) => {
								setGoalId(e.target.value);
								setMilestoneId("");
							}}
							value={goalId}
						>
							<option value="">No goal</option>
							{goals.map((g) => (
								<option key={g.id} value={g.id}>
									{g.title}
								</option>
							))}
						</select>
					</label>
					<label>
						Milestone
						<select
							onChange={(e) => setMilestoneId(e.target.value)}
							value={milestoneId}
						>
							<option value="">No milestone</option>
							{goal?.milestones.map((m) => (
								<option key={m.id} value={m.id}>
									{m.title}
								</option>
							))}
						</select>
					</label>
				</div>
				<div className="three grid">
					<label>
						Date
						<input
							onChange={(e) => setDate(e.target.value)}
							required
							type="date"
							value={date}
						/>
					</label>
					<label>
						Start
						<input
							onChange={(e) => setStart(e.target.value)}
							required
							type="time"
							value={start}
						/>
					</label>
					<label>
						End
						<input
							onChange={(e) => setEnd(e.target.value)}
							required
							type="time"
							value={end}
						/>
					</label>
				</div>
				<small className="muted">
					Study time is separate from the goal deadline.
				</small>
				<div className="actions">
					<button onClick={close} type="button">
						Cancel
					</button>
					<button className="primary" type="submit">
						Create task
					</button>
				</div>
			</form>
		</div>
	);
}

function Auth({
	theme,
	setTheme,
	onSuccess,
}: {
	theme: string;
	setTheme: (value: string) => void;
	onSuccess: (user: { id: string; email: string }) => Promise<void>;
}) {
	const [mode, setMode] = useState<"login" | "register">("register");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	let submitLabel = mode === "register" ? "Create account" : "Sign in";
	if (busy) {
		submitLabel = "Please wait…";
	}
	return (
		<div className={`app ${theme} auth-page`}>
			<div className="auth-card">
				<div className="brand">
					<span className="brand-icon">✓</span>do-it
					<span className="coral">.</span>
				</div>
				<small className="auth-eyebrow">YOUR PERSONAL LEARNING SPACE</small>
				<h1>
					{mode === "register" ? "Make progress visible." : "Welcome back."}
				</h1>
				<p>
					Plan focused sessions, reflect on what you learn, and finish with
					something you made.
				</p>
				<form
					onSubmit={async (event) => {
						event.preventDefault();
						setBusy(true);
						setError("");
						try {
							const user =
								mode === "register"
									? await register({ data: { email, password } })
									: await login({ data: { email, password } });
							await onSuccess(user);
						} catch (cause) {
							setError(
								cause instanceof Error ? cause.message : "Could not sign in."
							);
						} finally {
							setBusy(false);
						}
					}}
				>
					<label>
						Email
						<input
							autoComplete="email"
							onChange={(event) => setEmail(event.target.value)}
							placeholder="you@example.com"
							required
							type="email"
							value={email}
						/>
					</label>
					<label>
						Password
						<input
							autoComplete={
								mode === "register" ? "new-password" : "current-password"
							}
							minLength={mode === "register" ? 12 : 1}
							onChange={(event) => setPassword(event.target.value)}
							placeholder={
								mode === "register" ? "At least 12 characters" : "Your password"
							}
							required
							type="password"
							value={password}
						/>
					</label>
					{error ? <div className="notice">{error}</div> : null}
					<button className="primary" disabled={busy} type="submit">
						{submitLabel}
					</button>
				</form>
				<div className="auth-switch">
					{mode === "register" ? "Already have an account?" : "New to Do-it?"}{" "}
					<button
						onClick={() => {
							setMode(mode === "register" ? "login" : "register");
							setError("");
						}}
						type="button"
					>
						{mode === "register" ? "Sign in" : "Create account"}
					</button>
				</div>
				<button
					className="theme-auth"
					onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
					type="button"
				>
					{theme === "dark" ? "☼ Light mode" : "☾ Dark mode"}
				</button>
			</div>
		</div>
	);
}
