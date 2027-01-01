import { Link } from "@tanstack/react-router";
import {
	ArrowRight,
	ArrowUpRight,
	CalendarDays,
	CirclePlus,
	House,
	Monitor,
	Route,
	Smartphone,
	Tablet,
} from "lucide-react";
import { useEffect, useRef } from "react";
import "./landing.css";
import { DailyChecklist, Journey, Memory, Planner } from "./feature-demos";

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
			<DailyChecklist />
		</div>
	</section>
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
	const hero = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const gradient = hero.current;
		const stage = gradient?.parentElement;
		if (!(gradient && stage)) {
			return;
		}
		const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
		const reset = () => {
			gradient.style.removeProperty("--pointer-x");
			gradient.style.removeProperty("--pointer-y");
			gradient.classList.remove("tracking");
		};
		const follow = (event: PointerEvent) => {
			if (!motion.matches || event.pointerType === "touch") {
				return;
			}
			const { left, top, width, height } = stage.getBoundingClientRect();
			const x = (event.clientX - left) / width - 0.5;
			const y = (event.clientY - top) / height - 0.5;
			gradient.style.setProperty("--pointer-x", String(x));
			gradient.style.setProperty("--pointer-y", String(y));
			gradient.style.setProperty("--glow-x", `${event.clientX - left}px`);
			gradient.style.setProperty("--glow-y", `${event.clientY - top}px`);
			gradient.classList.add("tracking");
		};
		stage.addEventListener("pointermove", follow);
		stage.addEventListener("pointerleave", reset);
		window.addEventListener("blur", reset);
		motion.addEventListener("change", reset);
		return () => {
			stage.removeEventListener("pointermove", follow);
			stage.removeEventListener("pointerleave", reset);
			window.removeEventListener("blur", reset);
			motion.removeEventListener("change", reset);
		};
	}, []);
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
				<div>
					<div className="public-hero" ref={hero}>
						<div aria-hidden="true" className="hero-glow" />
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
				</div>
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
				<section className="studio-feature device-feature">
					<div className="story-row">
						<div className="studio-copy">
							<small>04　/　Across devices</small>
							<h2>
								Your plan,
								<br />
								wherever you are.
							</h2>
							<p>
								Plan on your laptop. Check off a task on your phone. Sign in to
								the same account to pick up where you left off.
							</p>
							<ul className="platforms">
								<li>
									<Monitor /> Desktop
								</li>
								<li>
									<Tablet /> Tablet
								</li>
								<li>
									<Smartphone /> Phone
								</li>
							</ul>
						</div>
						<div aria-hidden="true" className="device-scene">
							<div className="device-laptop" />
							<div className="device-phone" />
						</div>
					</div>
				</section>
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
