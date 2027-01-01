import { GoalActions } from "../components/goal-actions";
import { Cover, GoalBoard, GoalForm } from "../components/goal-board";
import type { JournalProps } from "../components/memories";
import { Memories } from "../components/memories";
import { Month } from "../components/month";
import type { Page } from "../components/phone";
import { PhoneNav, tabs } from "../components/phone";
import { writeReflection } from "../diary";
import { replaceMemory } from "../memories";
import "../phone.css";
import { createFileRoute } from "@tanstack/react-router";
import { NotebookPen, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
	monday,
	offsetDay,
	reorder,
	reschedule,
	summarize,
	toggleDone,
} from "../checklist";
import { Agenda, useToday } from "../components/agenda";
import { Auth } from "../components/auth";
import {
	DeleteTask,
	TaskDetails,
	TaskForm,
	TaskList,
	TaskProperties,
} from "../components/checklist";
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
	const [view, setView] = useState<Page>("today");
	const [menu, setMenu] = useState(false);
	const [activeGoal, setActiveGoal] = useState("");
	const [activeTask, setActiveTask] = useState("");
	const [dialog, setDialog] = useState<
		"goal" | "edit" | "task" | "edit-task" | null
	>(null);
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
	const goal = store.goals.find((g) => g.id === activeGoal);
	const taskGoal = store.goals.find((g) => g.id === task?.goalId);
	const today = useToday(store.timeZone);
	const [goalFilter, setGoalFilter] = useState("");
	const [revision, setRevision] = useState(0);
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
		if ("serviceWorker" in navigator && import.meta.env.PROD) {
			navigator.serviceWorker
				.register("/sw.js")
				.catch(() => setNotice("Offline page unavailable."));
		}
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
					setRevision(version.current);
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
	const deleteTask = (item: Task) => {
		immediate.current = true;
		setStore((current) => ({
			...current,
			tasks: current.tasks.filter((entry) => entry.id !== item.id),
		}));
		setActiveTask("");
		setNotice("");
	};

	const visible = store.tasks.filter((item) => item.goalId === activeGoal);
	const videoGoalId = taskGoal?.id;
	const videoUrl = taskGoal?.youtube;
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
	const navigateTab = (page: Page) => {
		setView(page);
		setMenu(false);
		setActiveTask("");
		if (page === "calendar" && chosen === "") {
			setChosen(null);
		}
		window.scrollTo(0, 0);
	};
	const quickGoal = view === "calendar" ? goalFilter : "";
	const quickDate = {
		calendar: selected || today,
		goals: "",
		review: today,
		today: selected,
	}[view];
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
	const journal: JournalProps = {
		account: account.id,
		store,
		today,
		revision,
		save: (entry) => {
			immediate.current = true;
			setStore((current) => ({
				...current,
				memories: replaceMemory(current.memories ?? [], entry),
			}));
		},
		remove: (id) => {
			immediate.current = true;
			setStore((current) => ({
				...current,
				memories: current.memories?.filter((entry) => entry.id !== id),
			}));
		},
	};
	return (
		<div className={`app planner ${theme}`} data-menu={menu}>
			<PhoneNav
				add={() => setDialog("task")}
				navigate={navigateTab}
				view={view}
			/>
			{menu ? (
				<button
					aria-label="Close menu"
					className="dismiss-menu"
					onClick={() => setMenu(false)}
					type="button"
				/>
			) : null}
			<aside className="sidebar">
				<div className="brand">
					<span className="brand-icon">✓</span>do-it
					<span className="brand-accent">.</span>
				</div>
				<div className="nav-caption">WORKSPACE</div>
				{tabs.map(([key, text, Icon]) => (
					<button
						className={`nav ${view === key ? "selected" : ""}`}
						key={key}
						onClick={() => {
							navigateTab(key);
							setActiveTask("");
						}}
						type="button"
					>
						<Icon size={20} />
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
							setMenu(false);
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
							setMenu(false);
							setAccount(null);
							setGoalFilter("");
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
							<div className="forest-head">
								<h1>Welcome back</h1>
								<span>
									{new Date().toLocaleDateString("en-US", {
										weekday: "long",
										day: "numeric",
										month: "long",
										timeZone: store.timeZone,
									})}
								</span>
								<button
									aria-label="Account menu"
									onClick={() => setMenu(true)}
									type="button"
								>
									{account.email.slice(0, 2).toUpperCase()}
								</button>
							</div>
							<GoalBoard
								add={() => setDialog("goal")}
								collapse={() =>
									setStore((current) => ({
										...current,
										boardCollapsed: !current.boardCollapsed,
									}))
								}
								open={(id) => {
									setActiveGoal(id);
									navigateTab("goals");
								}}
								store={store}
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
					{view === "calendar" ? (
						<Month
							add={() => setDialog("task")}
							complete={complete}
							date={selected || today}
							filter={goalFilter}
							journal={journal}
							move={move}
							open={setActiveTask}
							revision={revision}
							select={select}
							setFilter={setGoalFilter}
							sort={sort}
							store={store}
							today={today}
						/>
					) : null}
					{view === "goals" &&
						(goal ? (
							<>
								<button
									className="primary"
									onClick={() => setDialog("edit")}
									type="button"
								>
									Edit goal
								</button>
								<h1>{goal.title}</h1>
								<GoalActions
									account={account.id}
									apply={(next) => {
										immediate.current = true;
										setStore(next);
									}}
									goal={goal}
									key={`actions-${goal.id}`}
									onDeleted={() => {
										setActiveGoal("");
										navigateTab("today");
									}}
									open={setActiveGoal}
									store={store}
								/>
								<p>{goal.deadline}</p>
								<Cover goal={goal} />
								{goal.why ? (
									<>
										<h2>My Why</h2>
										<p>{goal.why}</p>
									</>
								) : null}
								<h2>Learning output</h2>
								<p>
									{goal.output ||
										"Add an output in Edit goal before verifying."}
								</p>
								<div className="stat-strip">
									<div>
										<small>GOAL STATUS</small>
										<strong>{goal.status}</strong>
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
										disabled={goal.status !== "active" || !goal.output.trim()}
										onChange={() => {
											immediate.current = true;
											editGoal(goal.id, (g) => ({
												...g,
												verified: true,
												status: "achieved",
											}));
										}}
										type="checkbox"
									/>{" "}
									Mark as achieved · I made and verified this output
								</label>
								<GoalVideoEditor
									key={goal.id}
									onSave={(youtube) =>
										setStore((s) => {
											const positions = { ...s.positions };
											if (youtubeId(goal.youtube) !== youtubeId(youtube)) {
												delete positions[goal.id];
											}
											return {
												...s,
												positions,
												goals: s.goals.map((g) =>
													g.id === goal.id ? { ...g, youtube } : g
												),
											};
										})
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
								/>{" "}
								<Memories {...journal} goalId={goal.id} />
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
								eyebrow="PERSONAL JOURNEY"
								subtitle="Your story in chapters"
								title="Journey"
							/>
							<a className="weekly-link" href="#weekly-review">
								Weekly review ↓
							</a>
							<Memories
								{...journal}
								customize={(id, title, cover) => {
									immediate.current = true;
									setStore((s) => ({
										...s,
										chapterStyles: {
											...s.chapterStyles,
											[id]: { title, cover },
										},
									}));
								}}
							/>
							<h2 id="weekly-review">Weekly review</h2>
							<p>
								{start} – {end}
							</p>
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
				<TaskDetails close={() => setActiveTask("")}>
					<div className="task-body">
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
						{Boolean(task.description) && (
							<p className="task-description">{task.description}</p>
						)}
						<TaskProperties
							date={task.plannedDate ?? ""}
							goalId={task.goalId}
							goals={store.goals}
							setDate={(date) => {
								if (!task.done) {
									move([task.id], date || undefined);
									return;
								}
								immediate.current = true;
								editTask(task.id, (current) => ({
									...current,
									plannedDate: date || undefined,
								}));
							}}
							setGoal={(goalId) => {
								immediate.current = true;
								editTask(task.id, (current) => ({
									...current,
									goalId,
									milestoneId: "",
								}));
							}}
						/>
						{notice ? <p className="notice">{notice}</p> : null}
						{taskGoal && youtubeId(taskGoal.youtube) && (
							<>
								<Section title="Watch goal video" />
								<div className="video">
									<div id="video-player" />
								</div>
								<div className="video-footer">
									<span>
										Resume near{" "}
										{Math.floor((store.positions[taskGoal.id] || 0) / 60)}:
										{String((store.positions[taskGoal.id] || 0) % 60).padStart(
											2,
											"0"
										)}
									</span>
									<a
										href={taskGoal.youtube}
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
								<NotebookPen />
								{task.reflection ? "Reflection" : "Add reflection"}
							</summary>
							<textarea
								aria-label="Reflection"
								className="big-input"
								onChange={(e) => {
									const { value } = e.currentTarget;
									editTask(task.id, (t) => writeReflection(t, value, today));
								}}
								placeholder="What did you understand, try, or get stuck on?"
								value={task.reflection}
							/>
						</details>
					</div>
					<div className="task-buttons">
						<DeleteTask confirm={() => deleteTask(task)} task={task} />
						<button
							className="task-primary"
							onClick={() => setDialog("edit-task")}
							type="button"
						>
							<Pencil />
							Edit task
						</button>
					</div>
				</TaskDetails>
			)}
			{dialog === "goal" || dialog === "edit" ? (
				<GoalForm
					account={account.id}
					close={() => setDialog(null)}
					goal={dialog === "edit" ? goal : undefined}
					save={(g) => {
						immediate.current = true;
						if (dialog === "edit") {
							editGoal(g.id, () => g);
						} else {
							setStore((current) => ({
								...current,
								goals: [...current.goals, g],
							}));
						}
						setActiveGoal(g.id);
						navigateTab("goals");
						setDialog(null);
					}}
				/>
			) : null}
			{dialog === "edit-task" && task && (
				<TaskForm
					close={() => setDialog(null)}
					date=""
					goalId=""
					goals={store.goals}
					key={task.id}
					save={(fields) => {
						immediate.current = true;
						editTask(task.id, (current) => ({
							...current,
							...fields,
							milestoneId:
								current.goalId === fields.goalId ? current.milestoneId : "",
						}));
						setDialog(null);
					}}
					task={task}
					today={today}
				/>
			)}
			{dialog === "task" && (
				<TaskForm
					close={() => setDialog(null)}
					date={quickDate}
					goalId={view === "goals" ? activeGoal : quickGoal}
					goals={store.goals}
					save={(fields) => {
						if (
							view === "calendar" &&
							goalFilter &&
							fields.goalId !== goalFilter
						) {
							setGoalFilter("");
						}
						const id = uid();
						immediate.current = true;
						setStore((s) => ({
							...s,
							tasks: [
								...s.tasks,
								{
									...fields,
									id,
									done: false,
									sessions: [],
									reflection: "",
									milestoneId: "",
									order: s.tasks.reduce(
										(max, item) => Math.max(max, item.order + 1),
										0
									),
								},
							],
						}));
						setDialog(null);
					}}
					today={today}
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
