import { Link } from "@tanstack/react-router";
import {
	ArrowRight,
	ArrowUpRight,
	CalendarDays,
	ChevronUp,
	Circle,
	CircleCheck,
	CirclePlus,
	House,
	LockKeyhole,
	Route,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./landing.css";

export const Brand = ({ compact = false }: { compact?: boolean }) => (
	<Link className="public-brand" search={{}} to="/">
		<span aria-hidden="true" className="brand-icon">
			✓
		</span>
		{compact ? "do-it." : "Do-it"}
	</Link>
);
const StartLink = () => (
	<Link className="public-cta" search={{ auth: "register" }} to="/">
		Start planning <ArrowRight size={20} />
	</Link>
);
const Login = () => (
	<Link className="studio-login" search={{ auth: "login" }} to="/">
		Log in <ArrowUpRight size={18} />
	</Link>
);

const goals = [
	["Watercolor", "finished"],
	["Field journaling", "journal"],
	["Trail sketches", "trail"],
] as const;
const samples = [
	"Paint a second layer of mist",
	"Sketch the lakeshore",
	"Mix two shades of pine green",
];
const Preview = () => (
	<section aria-label="Try a sample checklist" className="sample-board">
		<div className="sample-rail">
			<Brand compact />
			<a href="#home">
				<House />
				Home
			</a>
			<a href="#calendar">
				<CalendarDays />
				Calendar
			</a>
			<a href="#journey">
				<Route />
				Journey
			</a>
			<strong>Goals</strong>
			{goals.map(([name]) => (
				<span key={name}>•　{name}</span>
			))}
		</div>
		<div className="sample-main">
			<Link
				aria-label="Sign up to add a task"
				className="sample-add"
				search={{ auth: "register" }}
				to="/"
			>
				<CirclePlus />
			</Link>
			<strong className="welcome">Welcome back</strong>
			<strong>Goal Board</strong>
			<div className="sample-goals">
				{goals.map(([name, cover]) => (
					<div key={name}>
						<div style={{ backgroundImage: `url(/forest/${cover}.webp)` }} />
						<span>{name}</span>
					</div>
				))}
			</div>
			<div className="sample-today">
				<strong>Today</strong>
				<span>Inbox (2)</span>
			</div>
			<div className="sample-week">
				{["M14", "T15", "W16", "T17", "F18", "S19", "S20"].map((day) => (
					<span key={day}>
						{day[0]}
						<b>{day.slice(1)}</b>
					</span>
				))}
			</div>
			{samples.map((title) => (
				<label className="sample-task" key={title}>
					<input defaultChecked={title === samples.at(-1)} type="checkbox" />
					<Circle />
					<CircleCheck />
					<span>{title}</span>
				</label>
			))}
		</div>
	</section>
);

const Planner = () => {
	const [result, setResult] = useState("");
	const [pick, setPick] = useState(false);
	const [done, setDone] = useState(false);
	return (
		<div className="sample-plan">
			<div className="plan-paper">
				<strong aria-live="polite">{result || "From yesterday"}</strong>
				<ChevronUp aria-hidden="true" />
				<label className="sample-task">
					<input
						checked={done}
						onChange={(e) => setDone(e.target.checked)}
						type="checkbox"
					/>
					<Circle />
					<CircleCheck />
					<span>Sketch the lakeshore</span>
				</label>
				<small>Trail sketches</small>
				<div className="sample-options">
					{result || done ? (
						<button
							onClick={() => {
								setResult("");
								setDone(false);
								setPick(false);
							}}
							type="button"
						>
							Reset demo
						</button>
					) : null}
					{!(result || done || pick) && (
						<>
							<button onClick={() => setResult("Today")} type="button">
								Move to today
							</button>
							<button onClick={() => setPick(true)} type="button">
								Pick a date
							</button>
							<button onClick={() => setResult("Inbox")} type="button">
								Plan later
							</button>
						</>
					)}
					{pick && !result && !done && (
						<>
							<input
								aria-label="New task date"
								onChange={(e) => {
									if (e.target.value) {
										setResult(e.target.value);
									}
								}}
								type="date"
							/>
							<button onClick={() => setPick(false)} type="button">
								Cancel
							</button>
						</>
					)}
				</div>
			</div>
		</div>
	);
};
const Memory = () => (
	<article className="sample-memory">
		<div aria-label="Painting pine trees in watercolor" role="img" />
		<small>
			<LockKeyhole size={15} />
			Private memory　·　Sep 16
		</small>
		<h3>The first clear morning</h3>
		<p>I let the paper dry between layers. The trees finally look far away.</p>
	</article>
);
const Journey = () => (
	<article className="sample-journey">
		<div />
		<small>Chapter 03　/　Current</small>
		<h3>Finding my own colors</h3>
		<p>Aug 14 – Present　·　12 memories</p>
	</article>
);
const features = [
	{
		id: "planner",
		nav: "Daily planner",
		label: "01　/　Daily planner",
		title: (
			<>
				A plan you can
				<br />
				change.
			</>
		),
		description:
			"Add a task with just a title. Pick a day or keep it in your Inbox until you’re ready. If you miss a day, you choose what moves.",
		Demo: Planner,
	},
	{
		id: "calendar",
		nav: "Calendar",
		label: "02　/　Calendar & Memories",
		title: (
			<>
				Remember what
				<br />
				worked.
			</>
		),
		description:
			"See what you planned and what you finished on each date. Save a photo, write a private note and come back later to add a reflection.",
		Demo: Memory,
	},
	{
		id: "journey",
		nav: "Journey",
		label: "03　/　Journey",
		title: (
			<>
				See how far
				<br />
				you’ve come.
			</>
		),
		description:
			"Journey turns changes in your goals into chapters. Revisit a milestone, see where you changed direction and write a weekly review.",
		Demo: Journey,
	},
] as const;

export const Landing = () => {
	const root = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!(root.current && "IntersectionObserver" in window)) {
			return;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						entry.target.classList.add("arrived");
						observer.unobserve(entry.target);
					}
				}
			},
			{ threshold: 0 }
		);
		for (const node of root.current.querySelectorAll(
			".story-row,.sample-board,.public-footer"
		)) {
			observer.observe(node);
		}
		return () => observer.disconnect();
	}, []);
	return (
		<div className="app light public-home" id="home" ref={root}>
			<header className="public-nav">
				<Brand compact />
				<nav aria-label="Features">
					{features.map(({ id, nav }) => (
						<a href={`#${id}`} key={id}>
							{nav}
						</a>
					))}
				</nav>
				<Login />
			</header>
			<main>
				<div className="public-hero">
					<h1>
						What will you <span>learn today?</span>
					</h1>
					<p>
						Choose a goal, plan a small step and keep a record of what you
						learn.
					</p>
					<StartLink />
				</div>
				<Preview />
				{features.map(({ id, label, title, description, Demo }) => (
					<section className="studio-feature" id={id} key={id}>
						<div className="story-row">
							<div className="studio-copy">
								<small>{label}</small>
								<h2>{title}</h2>
								<p>{description}</p>
							</div>
							<Demo />
						</div>
					</section>
				))}
			</main>
			<footer className="public-footer">
				<h2>What’s your first step?</h2>
				<StartLink />
				<div>
					<Link search={{}} to="/">
						do-it.
					</Link>
					<Login />
				</div>
			</footer>
		</div>
	);
};
