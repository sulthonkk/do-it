import { CalendarDays, House, Plus, Route } from "lucide-react";

export type Page = "today" | "calendar" | "review" | "goals";
export const tabs = [
	["today", "Home", House],
	["calendar", "Calendar", CalendarDays],
	["review", "Journey", Route],
] as const;
export const PhoneNav = ({
	view,
	navigate,
	add,
}: {
	view: Page;
	navigate: (v: Page) => void;
	add: () => void;
}) => (
	<nav aria-label="Planner" className="phone-nav">
		{tabs.map(([key, label, Icon]) => (
			<button
				aria-current={view === key ? "page" : undefined}
				key={key}
				onClick={() => navigate(key)}
				type="button"
			>
				<Icon />
				{label}
			</button>
		))}
		<button aria-label="Add task" onClick={add} type="button">
			<Plus />
		</button>
	</nav>
);
