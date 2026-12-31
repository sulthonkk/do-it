import { useState } from "react";
import { StudioIcon } from "./studio-icon";
import { useDemoClock } from "./use-demo-clock";
import "./learning-previews.css";

const sessions = [
	{ day: "Wed", date: 10, title: "Paint the mountains", time: "10:00 – 10:30" },
	{ day: "Fri", date: 12, title: "Practice pine trees", time: "16:30 – 17:00" },
	{
		day: "Sat",
		date: 13,
		title: "Add reflections in the lake",
		time: "09:00 – 09:45",
	},
];
const studyDays = ["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"];

export const PlannerDemo = () => {
	const [selected, select] = useState<number | null>(null);
	const { element, tick, reducedMotion } = useDemoClock(
		2600,
		selected !== null,
		1900
	);
	const current =
		selected ?? sessions[reducedMotion ? 0 : tick % sessions.length].date;
	return (
		<div className="studio-planner" ref={element}>
			<div className="studio-week">
				<div className="studio-week-title">
					<h3>Next 7 days</h3>
					<span>June 10 – 16</span>
				</div>
				<div className="studio-days">
					{studyDays.map((day, index) => {
						const date = index + 10;
						const planned = sessions.some((s) => s.date === date);
						return (
							<button
								aria-label={`${day}, June ${date}`}
								aria-pressed={current === date}
								data-planned={planned}
								disabled={!planned}
								key={day}
								onClick={() => select(date)}
								type="button"
							>
								{day}
								<strong>{date}</strong>
							</button>
						);
					})}
				</div>
				{sessions.map(({ day, date, title, time }) => (
					<button
						aria-pressed={current === date}
						className="studio-slot"
						key={title}
						onClick={() => select(date)}
						type="button"
					>
						<span>
							{day}
							<span className="slot-detail"> {date}</span>
						</span>
						<strong>{title}</strong>
						<span>
							{time.slice(0, 5)}
							<span className="slot-detail">{time.slice(5)}</span>
						</span>
					</button>
				))}
			</div>
		</div>
	);
};

const steps = [
	"Layer the mountains",
	"Practice pine trees",
	"Add reflections in the lake",
];
const progressSequence = [1, 2, 2, 3, 3, 2];
export const MilestoneDemo = () => {
	const [manual, setManual] = useState<boolean[] | null>(null);
	const { element, tick, reducedMotion } = useDemoClock(1650, !!manual, 1100);
	const count = reducedMotion
		? 2
		: progressSequence[tick % progressSequence.length];
	const done = manual ?? steps.map((_, i) => i < count);
	const progress = done.filter(Boolean).length;
	return (
		<div className="studio-milestones" ref={element}>
			<div className="studio-paint">
				<span>Watercolor</span>
				<h3>Paint a landscape</h3>
				<div className="studio-progress">
					<span>
						{progress} of {steps.length} steps
					</span>
					<div className="studio-track">
						<div style={{ transform: `scaleX(${progress / steps.length})` }} />
					</div>
				</div>
				{steps.map((title, i) => (
					<label className="studio-step" key={title}>
						<input
							checked={done[i]}
							onChange={() =>
								setManual(done.map((value, k) => (i === k ? !value : value)))
							}
							type="checkbox"
						/>
						<span className="studio-check">
							<StudioIcon name="check" />
						</span>
						<span>{title}</span>
					</label>
				))}
			</div>
		</div>
	);
};

const weeks = [
	{
		label: "June 1 – 7",
		days: [2, 1, 0, 2, 1, 0, 0],
		open: 3,
		note: "My first washes dried too fast. I’ll try wetter paper for the mountains next week.",
	},
	{
		label: "June 8 – 14",
		days: [1, 0, 2, 1, 1, 3, 0],
		open: 2,
		note: "The distant hills look softer with more water. Next week I’ll try the same trick on the lake.",
	},
];
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const WeeklyReview = () => {
	const [choice, setChoice] = useState<number | null>(null);
	const { element, tick, reducedMotion } = useDemoClock(
		4900,
		choice !== null,
		5600
	);
	const current = choice ?? (reducedMotion ? 1 : 1 - (tick % 2));
	const { label, days, open } = weeks[current];
	return (
		<div className="studio-review" ref={element}>
			<div className="studio-week-title">
				<h3>{label}</h3>
				<div>
					<button
						aria-label="Previous week"
						disabled={!current}
						onClick={() => setChoice(0)}
						type="button"
					>
						<StudioIcon name="previous" />
					</button>
					<button
						aria-label="Next week"
						disabled={current === 1}
						onClick={() => setChoice(1)}
						type="button"
					>
						<StudioIcon name="next" />
					</button>
				</div>
			</div>
			<span>
				{days.reduce((a, b) => a + b, 0)} tasks completed · {open} open
			</span>
			<ul aria-label="Completed tasks by day" className="studio-chart">
				{weekdays.map((day, i) => (
					<li data-peak={days[i] === Math.max(...days)} key={day}>
						<div
							className="studio-column"
							style={{ transform: `translateY(${((3 - days[i]) * 100) / 3}%)` }}
						>
							<strong>{days[i]}</strong>
							<div />
						</div>
						<span>{day}</span>
					</li>
				))}
			</ul>
			<div className="studio-reflection">
				<StudioIcon name="note" />
				<div>
					{weeks.map((week, i) => (
						<span aria-hidden={i !== current} key={week.label}>
							{week.note}
						</span>
					))}
				</div>
			</div>
		</div>
	);
};
