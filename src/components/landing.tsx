import { Link } from "@tanstack/react-router";
import { MilestoneDemo, PlannerDemo, WeeklyReview } from "./learning-previews";
import { StudioIcon } from "./studio-icon";
import { WorkspaceTour } from "./workspace-tour";
import "./landing.css";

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
		Start your day now <StudioIcon name="arrow" />
	</Link>
);

const LogIn = ({ arrow = false }: { arrow?: boolean }) => (
	<Link className="studio-login" search={{ auth: "login" }} to="/">
		Log in {arrow ? <StudioIcon name="external" /> : null}
	</Link>
);

const features = [
	{
		id: "planner",
		nav: "Study planner",
		icon: "calendar",
		title: (
			<>
				Find time for
				<br />
				your next session.
			</>
		),
		description:
			"Give each task a spot in your week. Split a long lesson across a few days and return to the same video right where you left off.",
		Demo: PlannerDemo,
	},
	{
		id: "milestones",
		nav: "Milestones",
		label: "Goals & milestones",
		icon: "target",
		title: (
			<>
				Break a goal into
				<br />
				smaller steps.
			</>
		),
		description:
			"Pick one skill to practice at a time. Check off each step as you go, then put them all together in a finished piece.",
		Demo: MilestoneDemo,
	},
	{
		id: "review",
		nav: "Weekly review",
		icon: "chart",
		title: (
			<>
				Remember what
				<br />
				worked.
			</>
		),
		description:
			"Look back at the tasks you finished and what’s still open. Write down one thing you want to try next week.",
		Demo: WeeklyReview,
	},
] as const;

const Introduction = () => (
	<div className="studio-intro">
		<header className="public-nav studio-width">
			<Brand />
			<nav aria-label="Features">
				{features.map(({ id, nav }) => (
					<a href={`#${id}`} key={id}>
						{nav}
					</a>
				))}
			</nav>
			<LogIn arrow />
		</header>
		<div className="public-hero">
			<h1>
				Make learning <span>part of your day.</span>
			</h1>
			<p>
				Plan a study session, pick up where you left off, <br />
				and see what you’ve learned each week.
			</p>
			<StartLink />
		</div>
		<WorkspaceTour />
	</div>
);

export const Landing = () => (
	<div className="app light public-home">
		<Introduction />
		<main>
			<div className="public-features studio-width">
				{features.map(({ Demo, ...feature }) => (
					<section className="studio-feature" id={feature.id} key={feature.id}>
						<div className="studio-copy">
							<p className="studio-label">
								<StudioIcon name={feature.icon} />
								{"label" in feature ? feature.label : feature.nav}
							</p>
							<h2>{feature.title}</h2>
							<p>{feature.description}</p>
						</div>
						<Demo />
					</section>
				))}
			</div>
			<section className="public-web">
				<div
					aria-label="Finished watercolor painting of the mountain lake from the lesson"
					className="studio-finished"
					role="img"
				/>
				<div className="studio-copy">
					<p className="studio-label">
						<StudioIcon name="globe" />
						Do-it on the web
					</p>
					<h2>
						What will you <br />
						learn next?
					</h2>
					<p>
						Set your first goal and make time for it. Do-it runs in your
						browser, with nothing to download.
					</p>
					<StartLink />
				</div>
			</section>
		</main>
		<footer className="public-footer studio-width">
			<Brand />
			<nav aria-label="Account">
				<LogIn />
				<StartLink />
			</nav>
			<p>A study planner for learning at your own pace.</p>
			<small>© Do-it</small>
		</footer>
	</div>
);
