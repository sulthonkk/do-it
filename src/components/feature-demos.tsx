import { Circle, CircleCheck, LockKeyhole, Pause, Play } from "lucide-react";
import { useState } from "react";
import { DemoPointer } from "./demo-pointer";
import { useDemoClock } from "./use-demo-clock";
import "./feature-demos.css";

const useLoop = (length: number, interval: number) => {
	const [paused, setPaused] = useState(false);
	const { element, tick, setTick } = useDemoClock(interval, paused, interval);
	const select = (step: number) => {
		setPaused(true);
		setTick(step);
	};
	return {
		element,
		step: tick % length,
		paused,
		setPaused,
		select,
	};
};

type Loop = ReturnType<typeof useLoop>;
const Playback = ({
	loop,
	name,
	restart,
}: {
	loop: Loop;
	name: string;
	restart?: () => void;
}) => {
	const label = `${loop.paused ? "Play" : "Pause"} ${name} demo`;
	return (
		<button
			aria-label={label}
			className="demo-toggle"
			data-paused={loop.paused}
			onClick={() => {
				if (loop.paused) {
					restart?.();
				}
				loop.setPaused(!loop.paused);
			}}
			title={label}
			type="button"
		>
			<Pause fill="currentColor" size={16} />
			<Play fill="currentColor" size={16} />
		</button>
	);
};

const Pointer = ({ show }: { show: boolean }) => (
	<i aria-hidden="true" className="demo-pointer" data-show={show}>
		<DemoPointer />
	</i>
);
const samples = [
	"Paint a second layer of mist",
	"Sketch the lakeshore",
	"Mix two shades of pine green",
];
const completedCounts = [1, 1, 2, 2, 3, 3];
export const DailyChecklist = () => {
	const loop = useLoop(completedCounts.length, 1250);
	const [manual, setManual] = useState<boolean[] | null>(null);
	const checks =
		manual ??
		samples.map(
			(_, index) =>
				index === samples.length - 1 || index < completedCounts[loop.step] - 1
		);
	const count = checks.filter(Boolean).length;
	return (
		<div className="demo-list" ref={loop.element}>
			<Playback loop={loop} name="checklist" restart={() => setManual(null)} />
			<div aria-hidden="true" className="demo-progress">
				<span style={{ transform: `scaleX(${count / samples.length})` }} />
			</div>
			{samples.map((title, i) => (
				<label className="sample-task" key={title}>
					<input
						checked={checks[i]}
						onChange={(e) => {
							loop.setPaused(true);
							setManual(
								checks.map((value, index) =>
									index === i ? e.target.checked : value
								)
							);
						}}
						onFocus={() => loop.setPaused(true)}
						type="checkbox"
					/>
					<Circle />
					<CircleCheck />
					<span>{title}</span>
					<Pointer show={!loop.paused && loop.step === 1 + i * 2 && i < 2} />
				</label>
			))}
		</div>
	);
};

const planSteps = [
	"pending",
	"move",
	"today",
	"check",
	"finished",
	"pending",
	"later",
	"inbox",
] as const;
export const Planner = () => {
	const loop = useLoop(planSteps.length, 1500);
	const [result, setResult] = useState("");
	const [pick, setPick] = useState(false);
	const [done, setDone] = useState(false);
	const step = planSteps[loop.step];
	const today = step === "today" || step === "check" || step === "finished";
	const scheduled = today || step === "inbox";
	const destination = step === "inbox" ? "Inbox" : "Today";
	const initialHeading = scheduled ? destination : "From yesterday";
	const heading = result || initialHeading;
	const checked = done || step === "finished";
	const reset = () => {
		setResult("");
		setDone(false);
		setPick(false);
		loop.select(0);
	};
	const choose = (value: string) => {
		loop.select(0);
		setResult(value);
	};
	const manual = !!result || done || pick;
	return (
		<div className="sample-plan" ref={loop.element}>
			<div className="plan-paper">
				<Playback
					loop={loop}
					name="planner"
					restart={() => {
						if (manual) {
							reset();
						}
					}}
				/>
				<strong>
					<span key={heading}>{heading}</span>
				</strong>
				<label className="sample-task">
					<input
						checked={checked}
						onChange={(e) => {
							if (scheduled) {
								setResult(destination);
							}
							loop.select(0);
							setDone(e.target.checked);
						}}
						onFocus={() => loop.setPaused(true)}
						type="checkbox"
					/>
					<Circle />
					<CircleCheck />
					<span>Sketch the lakeshore</span>
					<Pointer show={step === "check" && !loop.paused} />
				</label>
				<small>Trail sketches</small>
				<div
					className="sample-options"
					onFocusCapture={() => loop.setPaused(true)}
				>
					{result || done || scheduled ? (
						<button onClick={reset} type="button">
							Reset demo
						</button>
					) : null}
					{!(manual || scheduled) && (
						<>
							<button onClick={() => choose("Today")} type="button">
								Move to today
								<Pointer show={step === "move" && !loop.paused} />
							</button>
							<button
								onClick={() => {
									loop.select(0);
									setPick(true);
								}}
								type="button"
							>
								Pick a date
							</button>
							<button onClick={() => choose("Inbox")} type="button">
								Plan later
								<Pointer show={step === "later" && !loop.paused} />
							</button>
						</>
					)}
					{pick && !result && !done && (
						<>
							<input
								aria-label="New task date"
								onChange={(e) => {
									if (e.target.value) {
										choose(e.target.value);
									}
								}}
								type="date"
							/>
							<button onClick={reset} type="button">
								Cancel
							</button>
						</>
					)}
				</div>
			</div>
		</div>
	);
};

const memories = [
	{
		label: "Sep 16",
		cover: "lesson",
		title: "The first clear morning",
		text: "I let the paper dry between layers. The trees finally look far away.",
	},
	{
		label: "Sep 17",
		cover: "journal",
		title: "A note from the trail",
		text: "The lake looked almost silver. Next time I’ll leave more paper white.",
	},
	{
		label: "Sep 18",
		cover: "finished",
		title: "Looking back",
		text: "I tried less paint today. Now I can see the light on the lake.",
	},
];
const chapters = [
	{
		label: "01",
		cover: "journal",
		title: "My first sketchbook",
		text: "Jan 9 – May 9  ·  7 memories",
		event: "Started drawing",
	},
	{
		label: "02",
		cover: "trail",
		title: "A summer on foot",
		text: "May 10 – Aug 13  ·  9 memories",
		event: "Changed direction",
	},
	{
		label: "03",
		cover: "valley",
		title: "Finding my own colors",
		text: "Aug 14 – Present  ·  12 memories",
		event: "Current",
	},
];
const StoryDemo = ({ journey = false }: { journey?: boolean }) => {
	const slides = journey ? chapters : memories;
	// Each slide has two reading beats and a cue pointing at the next selection.
	const beats = 3;
	const loop = useLoop(slides.length * beats, 1400);
	const current = Math.floor(loop.step / beats);
	const cueNext = !loop.paused && loop.step % beats === beats - 1;
	const name = journey ? "journey" : "memory";
	return (
		<div className={`sample-${name} demo-story`} ref={loop.element}>
			<Playback loop={loop} name={name} />
			<div aria-hidden="true" className="demo-art">
				{slides.map((slide, i) => (
					<span
						data-active={current === i}
						key={slide.cover}
						style={{ backgroundImage: `url(/forest/${slide.cover}.webp)` }}
					/>
				))}
			</div>
			<div className="demo-pages">
				{slides.map((slide, i) => (
					<article
						aria-hidden={current !== i}
						inert={current !== i}
						key={slide.label}
					>
						<small>
							{"event" in slide ? (
								`Chapter ${slide.label}　/　${slide.event}`
							) : (
								<>
									<LockKeyhole size={15} />
									Private memory　·　{slide.label}
								</>
							)}
						</small>
						<h3>{slide.title}</h3>
						<p>{slide.text}</p>
					</article>
				))}
			</div>
			<div className="demo-switch">
				{slides.map(({ label }, i) => (
					<button
						aria-label={journey ? `Chapter ${label}` : label}
						aria-pressed={current === i}
						key={label}
						onClick={() => loop.select(i * beats)}
						type="button"
					>
						{label}
						<Pointer show={cueNext && i === (current + 1) % slides.length} />
					</button>
				))}
			</div>
		</div>
	);
};
export const Journey = () => <StoryDemo journey />;
export const Memory = () => <StoryDemo />;
