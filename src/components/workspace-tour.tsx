import { useEffect, useRef, useState } from "react";
import { DemoPointer } from "./demo-pointer";
import { StudioIcon } from "./studio-icon";
import { useDemoClock } from "./use-demo-clock";
import "./workspace-tour.css";

interface Session {
	done: boolean;
	goal: string;
	reflection: string;
	time: string;
	title: string;
}
const initialSessions: Session[] = [
	{
		title: "Review kana flashcards",
		goal: "Japanese",
		time: "08:00",
		done: true,
		reflection: "I can read the first five vowels from memory.",
	},
	{
		title: "Paint the mountains",
		goal: "Watercolor",
		time: "10:00",
		done: false,
		reflection: "",
	},
	{
		title: "Sketch a homepage",
		goal: "Web design",
		time: "16:00",
		done: false,
		reflection: "",
	},
];
const [japanese, lesson, design] = initialSessions;
const sampleReflection = "The distant hills look softer with more water.";
const firstNewSession = 17 * 60;
const sessionMinutes = 15;
const remainingSlots = (24 * 60 - firstNewSession) / sessionMinutes;
const savedPosition = 272;
const duration = 720;
const timecode = (time: number) =>
	[Math.floor(time / 60), time % 60]
		.map((n) => String(n).padStart(2, "0"))
		.join(":");

const usePreviewTilt = () => {
	const panel = useRef<HTMLElement>(null);
	useEffect(() => {
		const board = panel.current;
		if (!board) {
			return;
		}
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
		let frame = 0;
		const update = () => {
			frame = 0;
			const distance = board.getBoundingClientRect().top / window.innerHeight;
			const tilt = reduced.matches
				? 0
				: Math.max(0, Math.min(1, (distance - 0.28) / 0.38));
			board.style.setProperty("--tilt", String(tilt));
		};
		const schedule = () => {
			if (!frame) {
				frame = window.requestAnimationFrame(update);
			}
		};
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule);
		reduced.addEventListener("change", update);
		update();
		return () => {
			window.cancelAnimationFrame(frame);
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
			reduced.removeEventListener("change", update);
		};
	}, []);
	return panel;
};

const DemoSidebar = ({
	onToday,
	onGoal,
}: {
	onToday: () => void;
	onGoal: (session: Session) => void;
}) => (
	<div className="studio-side">
		<strong>
			<span className="brand-icon">✓</span>Do-it
		</strong>
		<button className="studio-today-link" onClick={onToday} type="button">
			<StudioIcon name="sun" />
			Today
		</button>
		<a href="#planner">
			<StudioIcon name="calendar" />
			Next 7 days
		</a>
		<a href="#review">
			<StudioIcon name="chart" />
			Review
		</a>
		<a className="studio-goals-link" href="#milestones">
			Goals
			<StudioIcon name="target" />
		</a>
		{[lesson, japanese, design].map((s) => (
			<button
				className="studio-goal"
				data-goal={s.goal}
				key={s.goal}
				onClick={() => onGoal(s)}
				type="button"
			>
				{s.goal}
			</button>
		))}
	</div>
);

const AddSession = ({
	onAdd,
	onClose,
}: {
	onAdd: (title: string) => void;
	onClose: () => void;
}) => {
	const field = useRef<HTMLInputElement>(null);
	useEffect(() => {
		field.current?.focus();
	}, []);
	return (
		<form
			className="studio-add-form"
			onSubmit={(e) => {
				e.preventDefault();
				const title = field.current?.value.trim();
				if (title) {
					onAdd(title);
				}
			}}
		>
			<input
				aria-label="Sample task name"
				maxLength={48}
				onKeyDown={(e) => {
					if (e.key === "Escape") {
						onClose();
					}
				}}
				placeholder="Task name"
				ref={field}
				required
			/>
			<button className="studio-add" type="submit">
				Add
			</button>
			<button aria-label="Cancel new task" onClick={onClose} type="button">
				<StudioIcon name="close" />
			</button>
		</form>
	);
};

interface PreviewProps {
	active: Session;
	add: (title: string) => void;
	select: (s: Session) => void;
	tasks: Session[];
}
const SessionList = ({ active, tasks, select, add }: PreviewProps) => {
	const [adding, setAdding] = useState(false);
	const count = tasks.filter((s) => s.done).length;
	const list = useRef<HTMLDivElement>(null);
	const activeIndex = tasks.indexOf(active);
	useEffect(() => {
		const container = list.current;
		const row = container?.children[activeIndex];
		if (
			!(container && row instanceof HTMLElement) ||
			tasks.length === initialSessions.length
		) {
			return;
		}
		const offset = row.offsetTop;
		if (offset < container.scrollTop) {
			container.scrollTop = offset;
		} else if (
			offset + row.offsetHeight >
			container.scrollTop + container.clientHeight
		) {
			container.scrollTop = offset + row.offsetHeight - container.clientHeight;
		}
	}, [activeIndex, tasks.length]);
	return (
		<div className="studio-tasks">
			<div className="studio-tasks-head">
				<h2>Today</h2>
				<button
					className="studio-add"
					disabled={tasks.length >= initialSessions.length + remainingSlots}
					onClick={() => {
						select(active);
						setAdding(true);
					}}
					type="button"
				>
					<StudioIcon name="plus" />
					Add task
				</button>
			</div>
			<p>Wednesday, June 10</p>
			<div className="studio-summary">
				{count} of {tasks.length} sessions complete
			</div>
			<div className="studio-track">
				<div style={{ transform: `scaleX(${count / tasks.length})` }} />
			</div>
			{adding ? (
				<AddSession
					onAdd={(title) => {
						add(title);
						setAdding(false);
					}}
					onClose={() => setAdding(false)}
				/>
			) : null}
			<div className="studio-task-list" ref={list}>
				{tasks.map((task) => (
					<button
						aria-pressed={task === active}
						className="studio-task"
						data-done={task.done}
						data-goal={task.goal}
						key={task.time}
						onClick={() => select(task)}
						type="button"
					>
						<span className="studio-check">
							<StudioIcon name="check" />
						</span>
						<strong>{task.title}</strong>
						<time>{task.time}</time>
						<span className="studio-goal">{task.goal}</span>
						{task.goal === lesson.goal && (
							<span className="studio-pointer">
								<DemoPointer />
							</span>
						)}
					</button>
				))}
			</div>
		</div>
	);
};

const LessonPlayer = ({
	phase,
	interact,
}: {
	phase: number;
	interact: () => void;
}) => {
	const [playing, setPlaying] = useState(false);
	const [position, setPosition] = useState<number | null>(null);
	const autoPlaying = phase >= 2 && phase <= 6;
	const running = autoPlaying || playing;
	const elapsed =
		position ??
		savedPosition + Math.min(3, Math.max(0, Math.floor((phase - 2) * 0.7)));
	const [tick, setTick] = useState(0);
	useEffect(() => {
		if (!playing) {
			return;
		}
		const timer = window.setInterval(() => {
			if (!document.hidden) {
				setTick((value) => value + 1);
			}
		}, 1000);
		return () => window.clearInterval(timer);
	}, [playing]);
	const time = Math.min(duration, elapsed + tick);
	useEffect(() => {
		if (time === duration) {
			setPlaying(false);
		}
	}, [time]);
	const toggle = () => {
		interact();
		setPosition(time === duration ? savedPosition : time);
		setTick(0);
		setPlaying(!running || time === duration);
	};
	const pause = running && time < duration;
	const action = pause ? "Pause" : "Resume";
	return (
		<div className="studio-media">
			<button
				aria-label={`${action} lesson demo at ${timecode(time)}`}
				className="studio-player"
				data-playing={pause}
				onClick={toggle}
				type="button"
			>
				<span className="studio-play-icon" />
				<span className="studio-video-time">
					{timecode(time)} &nbsp;/&nbsp; 12:00
				</span>
				<span className="studio-track">
					<span style={{ transform: `scaleX(${time / duration})` }} />
				</span>
				<span className="studio-pointer">
					<DemoPointer />
				</span>
			</button>
			<button className="studio-resume" onClick={toggle} type="button">
				<span className="studio-play-icon" data-playing={pause} />
				{action} at {timecode(time)}
			</button>
		</div>
	);
};

interface DetailsProps {
	close: () => void;
	interact: () => void;
	phase: number;
	task: Session;
	update: (changes: Partial<Session>) => void;
}
const Details = ({ task, phase, update, close, interact }: DetailsProps) => {
	const watercolor = task.goal === lesson.goal;
	return (
		<div className="studio-detail">
			<div className="studio-detail-title">
				<span className="studio-task-goal">{task.goal}</span>
				<button
					aria-label="Close task details"
					className="studio-close"
					onClick={close}
					type="button"
				>
					<StudioIcon name="close" />
				</button>
				<h3>{task.title}</h3>
				<span className="studio-mobile-meta">
					{task.goal} · {task.time}
					{watercolor ? " – 10:30" : ""}
				</span>
			</div>
			{watercolor && <LessonPlayer interact={interact} phase={phase} />}
			<label className="studio-note">
				Reflection
				<textarea
					maxLength={180}
					onChange={(e) => update({ reflection: e.target.value })}
					onFocus={interact}
					placeholder="What did you learn?"
					rows={2}
					value={task.reflection}
				/>
			</label>
			<button
				aria-pressed={task.done}
				className="studio-complete"
				disabled={!(task.done || task.reflection.trim())}
				onClick={() => update({ done: !task.done })}
				type="button"
			>
				<span className="studio-check">
					<StudioIcon name="check" />
				</span>
				{task.done ? "Completed" : "Mark as complete"}
				<span className="studio-pointer">
					<DemoPointer />
				</span>
			</button>
		</div>
	);
};

const getPreviewTasks = (phase: number) => {
	if (phase < 7) {
		return initialSessions;
	}
	const reflection = sampleReflection.slice(0, (phase - 6) * 23);
	return initialSessions.map((s) =>
		s === lesson ? { ...s, reflection, done: phase >= 10 } : s
	);
};

export const WorkspaceTour = () => {
	const panel = usePreviewTilt();
	const [manual, setManual] = useState<Session[] | null>(null);
	const [selected, setSelected] = useState(lesson.time);
	const [open, setOpen] = useState(true);
	const { element, tick, reducedMotion } = useDemoClock(700, !!manual, 1000);
	const phase = manual || reducedMotion ? 0 : tick % 15;
	const tasks = manual ?? getPreviewTasks(phase);
	const active = tasks.find((s) => s.time === selected) ?? lesson;
	const select = (session: Session) => {
		setManual(tasks);
		setSelected(session.time);
		setOpen(true);
	};
	const add = (title: string) => {
		const minutes =
			firstNewSession +
			(tasks.length - initialSessions.length) * sessionMinutes;
		const next = {
			title,
			goal: "Practice",
			time: timecode(minutes),
			done: false,
			reflection: "",
		};
		setSelected(next.time);
		setOpen(true);
		setManual([...tasks, next]);
	};
	const update = (changes: Partial<Session>) => {
		setManual(tasks.map((s) => (s === active ? { ...s, ...changes } : s)));
	};
	return (
		<section
			aria-label="Interactive study planner demo"
			className="studio-stage"
			ref={panel}
		>
			<div
				className="studio-board"
				data-manual={!!manual}
				data-open={open}
				data-phase={phase}
				ref={element}
			>
				<DemoSidebar onGoal={select} onToday={() => select(lesson)} />
				<SessionList active={active} add={add} select={select} tasks={tasks} />
				<Details
					close={() => {
						setManual(tasks);
						setOpen(false);
					}}
					interact={() => setManual(tasks)}
					key={active.time}
					phase={phase}
					task={active}
					update={update}
				/>
			</div>
		</section>
	);
};
