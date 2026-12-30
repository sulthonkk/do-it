import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { DemoPointer } from "./demo-pointer";
import { useDemoClock } from "./use-demo-clock";
import { WorkspaceTour } from "./workspace-tour";
import "./landing.css";

const initialTasks = ["Plan the day", "Send project update"];
const newTask = "Review weekly plan";
// Each entry lasts one tick. Hold the completed task before the next addition.
const heroSequence = [
	"rest",
	"aimAdd",
	"add",
	"aimCheck",
	"check",
	"done",
	"done",
	"done",
	"done",
	"rest",
] as const;

export const Brand = () => (
	<Link className="public-brand" search={{}} to="/">
		<span aria-hidden="true" className="brand-icon">
			✓
		</span>
		Do-it
	</Link>
);

const StartLink = () => (
	<Link className="public-cta" search={{ auth: "register" }} to="/">
		Start your day now <span aria-hidden="true">→</span>
	</Link>
);

interface DemoTaskProps {
	checked: boolean;
	disabled?: boolean;
	onChange: (done: boolean) => void;
	title: string;
}

const DemoTask = ({ checked, disabled, title, onChange }: DemoTaskProps) => (
	<label className="demo-task">
		<input
			checked={checked}
			disabled={disabled}
			onChange={(event) => onChange(event.currentTarget.checked)}
			type="checkbox"
		/>
		<span className="demo-task-title">{title}</span>
	</label>
);

const TodayDemo = () => {
	const [manual, setManual] = useState<boolean[] | null>(null);
	const { element: stage, tick } = useDemoClock(570, manual !== null);
	const panel = useRef<HTMLDivElement>(null);
	const step = manual ? "rest" : heroSequence[tick % heroSequence.length];
	const added = step !== "rest" && step !== "aimAdd";
	const finished = step === "check" || step === "done";
	const checked = manual ?? (added ? [true, false, finished] : [true, false]);
	const hasSample = checked.length > initialTasks.length;
	const count = checked.filter(Boolean).length;
	const toggle = (index: number, done: boolean) => {
		setManual(
			checked.map((value, position) => (position === index ? done : value))
		);
	};

	useEffect(() => {
		const section = stage.current;
		const card = panel.current;
		if (!(section && card)) {
			return;
		}
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
		let frame = 0;
		const update = () => {
			frame = 0;
			const height = window.innerHeight;
			const start = Math.min(height * 0.85, 540);
			const end = Math.min(height * 0.36, 230);
			const { top } = section.getBoundingClientRect();
			const remaining =
				1 - Math.max(0, Math.min(1, (start - top) / (start - end)));
			card.style.setProperty(
				"--tilt",
				reduced.matches ? "0" : String(remaining)
			);
		};
		const schedule = () => {
			if (!frame) {
				frame = window.requestAnimationFrame(update);
			}
		};
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule);
		reduced.addEventListener("change", schedule);
		update();
		return () => {
			window.cancelAnimationFrame(frame);
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
			reduced.removeEventListener("change", schedule);
		};
	}, [stage]);

	return (
		<div className="public-stage" ref={stage}>
			<div
				className="public-sample public-demo"
				data-demo-step={step}
				ref={panel}
			>
				<div className="public-sample-title">
					<h2>Today</h2>
					<span
						aria-live={manual ? "polite" : undefined}
						className="public-count"
					>
						{count} of {checked.length} done
					</span>
				</div>
				<progress
					aria-label="Tasks complete"
					max={checked.length}
					value={count}
				/>
				<ul className="public-demo-list">
					{initialTasks.map((task, index) => (
						<li key={task}>
							<DemoTask
								checked={checked[index]}
								onChange={(done) => toggle(index, done)}
								title={task}
							/>
						</li>
					))}
					<li className="public-demo-slot" data-added={hasSample}>
						<button
							className="public-demo-add"
							disabled={hasSample}
							onClick={() => setManual([...checked, false])}
							type="button"
						>
							<span aria-hidden="true" className="add-sign">
								+
							</span>{" "}
							Add a task
						</button>
						<DemoTask
							checked={checked[initialTasks.length] ?? false}
							disabled={!hasSample}
							onChange={(done) => toggle(initialTasks.length, done)}
							title={newTask}
						/>
						<span aria-hidden="true" className="public-demo-pointer">
							<DemoPointer />
						</span>
					</li>
				</ul>
			</div>
		</div>
	);
};

const scheduleExamples = [
	{
		title: "Outline the project",
		time: "09:00",
		detail: "Set the scope.",
	},
	{
		title: "Review weekly plan",
		time: "11:30",
		detail: "Pick the next milestone.",
	},
	{
		title: "Send project update",
		time: "15:00",
		detail: "Share the first draft.",
	},
];

const TodayExample = () => {
	// Undefined follows autoplay, null means the user collapsed the last session.
	const [chosen, setChosen] = useState<number | null>();
	const { element, tick } = useDemoClock(2900, chosen !== undefined, 2200);
	const selected =
		chosen === undefined ? tick % scheduleExamples.length : chosen;
	return (
		<div className="public-sample" ref={element}>
			<div className="public-sample-title">
				<h3>Today</h3>
				<span className="public-count">{scheduleExamples.length} sessions</span>
			</div>
			<ul className="public-schedule">
				{scheduleExamples.map(({ title, time, detail }, index) => (
					<li key={title}>
						<button
							aria-expanded={selected === index}
							className="session-preview"
							onClick={() => setChosen(selected === index ? null : index)}
							type="button"
						>
							<time>{time}</time>
							<span className="session-marker" />
							<span className="session-copy">
								<strong>{title}</strong>
								<span
									aria-hidden={selected !== index}
									className="session-detail"
								>
									{detail}
								</span>
							</span>
						</button>
					</li>
				))}
			</ul>
		</div>
	);
};

const milestones = [
	{
		title: "Publish the first case study",
		steps: ["Draft outline", "Add project screenshots", "Review and publish"],
	},
	{
		title: "Build the portfolio site",
		steps: ["Choose a layout", "Link the case study", "Test on mobile"],
	},
];

const MilestoneRing = ({
	completed,
	total,
}: {
	completed: number;
	total: number;
}) => (
	<div className="demo-ring" data-complete={completed === total}>
		<svg aria-hidden="true" className="milestone-progress" viewBox="0 0 44 44">
			<circle cx="22" cy="22" r="19" />
			<circle
				cx="22"
				cy="22"
				pathLength="1"
				r="19"
				strokeDasharray="1"
				strokeDashoffset={1 - completed / total}
			/>
		</svg>
		<span>
			{completed}/{total}
		</span>
	</div>
);

const GoalExample = () => {
	const [manual, setManual] = useState<boolean[] | null>(null);
	const { element, tick } = useDemoClock(1550, manual !== null, 1400);
	const ticksPerMilestone = milestones[0].steps.length + 1;
	const phase = tick % ticksPerMilestone;
	const current = Math.floor(tick / ticksPerMilestone) % milestones.length;
	const checked =
		manual ?? milestones[current].steps.map((_, index) => index <= phase);
	const toggleStep = (index: number, done: boolean) => {
		setManual(
			checked.map((value, position) => (position === index ? done : value))
		);
	};
	return (
		<div className="public-sample milestone-sheets" ref={element}>
			<h3>Launch portfolio</h3>
			{milestones.map(({ title, steps }, sheet) => {
				const active = current === sheet;
				const completed = active
					? checked.filter(Boolean).length
					: steps.length;
				return (
					<div
						aria-hidden={!active}
						className="milestone-sheet"
						data-start={active && !manual && phase === 0}
						inert={!active}
						key={title}
					>
						<MilestoneRing completed={completed} total={steps.length} />
						<p>{title}</p>
						<ul>
							{steps.map((step, index) => (
								<li key={step}>
									<DemoTask
										checked={!active || checked[index]}
										onChange={(done) => toggleStep(index, done)}
										title={step}
									/>
								</li>
							))}
						</ul>
					</div>
				);
			})}
		</div>
	);
};

const reviewPeriods = [
	{ label: "This week", days: [1, 2, 1, 3, 0, 2, 1], open: 2 },
	{ label: "Last week", days: [2, 0, 2, 1, 2, 0, 0], open: 3 },
];
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const maxCompleted = Math.max(1, ...reviewPeriods.flatMap(({ days }) => days));

const ReviewExample = () => {
	const [week, setWeek] = useState<number | null>(null);
	const { element, tick } = useDemoClock(3900, week !== null, 3200);
	const current = week ?? tick % reviewPeriods.length;
	const { days, open } = reviewPeriods[current];
	const completed = days.reduce((total, day) => total + day, 0);
	return (
		<div className="public-sample" ref={element}>
			<div className="public-sample-title">
				<h3>Weekly review</h3>
				<div className="public-week-switch" data-period={current}>
					{reviewPeriods.map(({ label }, index) => (
						<button
							aria-pressed={current === index}
							key={label}
							onClick={() => setWeek(index)}
							type="button"
						>
							{label}
						</button>
					))}
				</div>
			</div>
			<p className="review-summary">
				<strong className="review-total">{completed} completed</strong> · {open}{" "}
				open
			</p>
			<ul aria-label="Tasks completed by day" className="review-chart">
				{weekdays.map((day, index) => (
					<li key={day}>
						<span className="review-bar">
							<span
								className="review-fill"
								style={{ transform: `scaleY(${days[index] / maxCompleted})` }}
							/>
							<span
								className="review-value"
								style={{
									transform: `translateY(-${(100 * days[index]) / maxCompleted}%)`,
								}}
							>
								{days[index]}
							</span>
						</span>
						{day}
					</li>
				))}
			</ul>
		</div>
	);
};

const features = [
	{
		name: "Today",
		title: "Know what’s due today",
		description: "Pick a session to see what’s next and when to start.",
		Example: TodayExample,
	},
	{
		name: "Goals & milestones",
		title: "Break goals into steps",
		description:
			"Check off each step to see how close you are to the next milestone.",
		Example: GoalExample,
	},
	{
		name: "Review",
		title: "See what you finished",
		description: "Compare completed and open tasks across weeks.",
		Example: ReviewExample,
	},
];

export const Landing = () => (
	<div className="app light public-home">
		<header className="public-nav public-width">
			<Brand />
			<nav aria-label="Account">
				<Link search={{ auth: "login" }} to="/">
					Log in
				</Link>
			</nav>
		</header>
		<main>
			<section className="public-hero public-width">
				<h1>
					Make a plan <span>for today.</span>
				</h1>
				<p>
					See what’s on your list, pick your next task, and make room for what
					matters.
				</p>
				<StartLink />
				<TodayDemo />
			</section>
			<section className="public-benefit public-width">
				<h2>Keep your next task in view.</h2>
				<p>Put today’s tasks in one list so it’s easy to pick what’s next.</p>
			</section>
			<div className="public-features public-width">
				{features.map(({ name, title, description, Example }) => (
					<section className="public-feature" key={name}>
						<div>
							<p className="public-feature-label">{name}</p>
							<h2>{title}</h2>
							<p>{description}</p>
						</div>
						<Example />
					</section>
				))}
			</div>
			<section className="public-benefit public-width">
				<h2>See how far you’ve come.</h2>
				<p>Check off a task or milestone, then see what’s still open.</p>
			</section>
			<section className="public-web public-width">
				<div className="public-browser">
					<div className="public-browser-bar">
						<span aria-hidden="true" className="public-browser-controls">
							● ● ●
						</span>{" "}
						Do-it · Web app
					</div>
					<WorkspaceTour />
				</div>
				<div>
					<h2>Open Do-it in your browser.</h2>
					<p>
						Plan your day, check off tasks, and track milestones from the Do-it
						web app. No download needed.
					</p>
					<StartLink />
				</div>
			</section>
		</main>
		<footer className="public-footer">
			<div className="public-width">
				<div>
					<Brand />
					<p>A task list for your day and the goals behind it.</p>
				</div>
				<nav aria-label="Footer">
					<Link search={{ auth: "login" }} to="/">
						Log in
					</Link>
					<StartLink />
				</nav>
			</div>
		</footer>
	</div>
);
