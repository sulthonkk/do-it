import { DemoPointer } from "./demo-pointer";
import { useDemoClock } from "./use-demo-clock";
import "./workspace-tour.css";

const phasesPerView = 4;
const phaseDurationMs = 1450;

interface SceneProps {
	phase: number;
}

const TaskMark = ({ done }: { done: boolean }) => (
	<span aria-hidden="true" className="tour-check" data-done={done}>
		✓
	</span>
);

const SessionScene = ({ phase }: SceneProps) => (
	<>
		<div className="tour-topline">
			<span>Launch portfolio</span>
			<span>09:00–09:45</span>
		</div>
		<h3 className="tour-title">
			<TaskMark done={phase === 3} />
			Write the case study
		</h3>
		<div className="tour-video" data-playing={phase === 1}>
			<span aria-hidden="true" className="tour-play">
				{phase === 1 ? "Ⅱ" : "▶"}
			</span>
			<div>
				<div className="tour-line">
					<strong>Goal video</strong>
					<span>{phase === 0 ? "Resume at 04:32" : "04:33 / 12:00"}</span>
				</div>
				<div aria-hidden="true" className="tour-video-track" />
			</div>
		</div>
		<div className="tour-note" data-written={phase >= 2}>
			<strong>Reflection</strong>
			<span>
				<em>{phase < 2 ? "What did you learn?" : "Lead with the result."}</em>
			</span>
		</div>
	</>
);

const sessions = [
	{ day: "Today", task: "Write the case study", time: "09:00" },
	{ day: "Thu", task: "Add screenshots", time: "10:30" },
	{ day: "Fri", task: "Publish portfolio", time: "15:00" },
];

const ScheduleScene = ({ phase }: SceneProps) => {
	const added = phase >= 2;
	return (
		<>
			<div className="tour-topline">
				<span>Next 7 days</span>
				<span>{added ? "3 sessions" : "2 sessions"}</span>
			</div>
			<h3 className="tour-title">Study sessions</h3>
			<ul className="tour-agenda">
				{sessions.map(({ day, task, time }, index) => (
					<li aria-hidden={!added && index === sessions.length - 1} key={task}>
						<strong>{day}</strong>
						<span>{task}</span>
						<time>{time}</time>
					</li>
				))}
			</ul>
			{!added && (
				<span className="tour-add">
					+ Add session
					<span aria-hidden="true" className="tour-pointer">
						<DemoPointer />
					</span>
				</span>
			)}
		</>
	);
};

const GoalScene = ({ phase }: SceneProps) => {
	const completed = Math.min(sessions.length, phase + 1);
	return (
		<>
			<div className="tour-topline">
				<span>Launch portfolio</span>
				<span className="tour-verification" data-verified={phase === 3}>
					{phase === 3 ? "✓ Output verified" : "In progress"}
				</span>
			</div>
			<div className="tour-line">
				<h3 className="tour-title">First case study</h3>
				<strong>
					{completed} / {sessions.length}
				</strong>
			</div>
			<progress
				aria-label="Case study steps"
				max={sessions.length}
				value={completed}
			/>
			<ul className="tour-steps">
				{sessions.map(({ task }, index) => (
					<li key={task}>
						<TaskMark done={index < completed} />
						<span>{task}</span>
					</li>
				))}
			</ul>
		</>
	);
};

const weeklyStats = [
	{ label: "Sessions planned", value: sessions.length },
	{ label: "Tasks completed", value: sessions.length },
	{ label: "Output verified", value: 1 },
];

const ReviewScene = ({ phase }: SceneProps) => (
	<>
		<div className="tour-topline">
			<span>Monday to Sunday</span>
			<span
				aria-hidden={phase !== 3}
				className="tour-saved"
				data-saved={phase === 3}
			>
				✓ Saved
			</span>
		</div>
		<h3 className="tour-title">Weekly review</h3>
		<dl className="tour-stats">
			{weeklyStats.map(({ label, value }) => (
				<div key={label}>
					<dt>{label}</dt>
					<dd>{value}</dd>
				</div>
			))}
		</dl>
		<div className="tour-note" data-written={phase >= 2}>
			<strong>Your reflection</strong>
			<span>
				<em>
					{phase < 2
						? "What will you do next week?"
						: "Next week, ask for feedback."}
				</em>
			</span>
		</div>
	</>
);

const views = [
	{ name: "Today", Scene: SessionScene },
	{ name: "Next 7 days", Scene: ScheduleScene },
	{ name: "Goals", Scene: GoalScene },
	{ name: "Review", Scene: ReviewScene },
];

export const WorkspaceTour = () => {
	const { element, tick, setTick, reducedMotion } = useDemoClock(
		phaseDurationMs,
		false,
		phaseDurationMs
	);
	const active = Math.floor(tick / phasesPerView) % views.length;
	const phase = reducedMotion ? phasesPerView - 1 : tick % phasesPerView;

	return (
		<div className="public-sample workspace-tour" ref={element}>
			<div className="tour-nav">
				{views.map(({ name }, index) => (
					<button
						aria-pressed={active === index}
						key={name}
						onClick={() => setTick(index * phasesPerView)}
						type="button"
					>
						{name}
					</button>
				))}
			</div>
			<div className="tour-scenes">
				{views.map(({ name, Scene }, index) => {
					const scenePhase = active === index ? phase : phasesPerView - 1;
					return (
						<div
							aria-hidden={active !== index}
							className="tour-scene"
							data-phase={scenePhase}
							key={name}
						>
							<Scene phase={scenePhase} />
						</div>
					);
				})}
			</div>
		</div>
	);
};
