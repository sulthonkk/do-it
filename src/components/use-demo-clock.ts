import { useEffect, useRef, useState } from "react";

export const useDemoClock = (
	interval: number,
	paused = false,
	firstDelay = 650
) => {
	const element = useRef<HTMLDivElement>(null);
	const [tick, setTick] = useState(0);
	const [reducedMotion, setReducedMotion] = useState(false);
	useEffect(() => {
		const target = element.current;
		if (!target || paused) {
			return;
		}
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
		setReducedMotion(reduced.matches);
		let visible = false;
		let timer: number | undefined;
		const sync = () => {
			window.clearInterval(timer);
			if (visible && !document.hidden && !reduced.matches) {
				timer = window.setTimeout(() => {
					setTick((current) => current + 1);
					timer = window.setInterval(
						() => setTick((current) => current + 1),
						interval
					);
				}, firstDelay);
			}
		};
		const updateMotion = () => {
			setReducedMotion(reduced.matches);
			sync();
		};
		const checkViewport = () => {
			const { bottom, height, top } = target.getBoundingClientRect();
			const visibleHeight =
				Math.min(bottom, window.innerHeight) - Math.max(top, 0);
			const inView =
				height > 0 &&
				visibleHeight >= Math.min(height, window.innerHeight) * 0.6;
			if (inView !== visible) {
				visible = inView;
				sync();
			}
		};
		window.addEventListener("scroll", checkViewport, { passive: true });
		window.addEventListener("resize", checkViewport);
		checkViewport();
		reduced.addEventListener("change", updateMotion);
		document.addEventListener("visibilitychange", sync);
		return () => {
			window.removeEventListener("scroll", checkViewport);
			window.removeEventListener("resize", checkViewport);
			window.clearInterval(timer);
			reduced.removeEventListener("change", updateMotion);
			document.removeEventListener("visibilitychange", sync);
		};
	}, [firstDelay, interval, paused]);
	return { element, tick, setTick, reducedMotion };
};
