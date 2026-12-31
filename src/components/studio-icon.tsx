const paths = {
	arrow: "M4 12h16m-7-7 7 7-7 7",
	external: "M5 19 19 5M6 5h13v13",
	calendar:
		"M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M8 3v4m8-4v4M3 10h18m-13 4h.2m4 0h.2m4 0h.2M8 17.5h.2m4 0h.2",
	target:
		"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0m-4 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
	chart: "M3 3v16q0 2 2 2h16M8 16v-4m5 4V6m5 10V9",
	globe:
		"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2Q4 12 12 22 20 12 12 2",
	sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
	plus: "M5 12h14M12 5v14",
	close: "M6 6l12 12M6 18 18 6",
	note: "M15 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5M2 8h4m-4 5h4m-4 4h4m5-6 8-8q2-2 4 1l-9 9-4 1z",
	check: "m5 12 4.5 4.5L19 7",
	next: "m9 5 7 7-7 7",
	previous: "m15 5-7 7 7 7",
};

export const StudioIcon = ({ name }: { name: keyof typeof paths }) => (
	<svg
		aria-hidden="true"
		fill="none"
		height="20"
		stroke="currentColor"
		strokeLinecap="round"
		strokeLinejoin="round"
		strokeWidth={name === "check" ? 2.6 : 1.8}
		viewBox="0 0 24 24"
		width="20"
	>
		<path d={paths[name]} />
	</svg>
);
