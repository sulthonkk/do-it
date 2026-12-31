const cacheName = "do-it-shell-v1";
self.addEventListener("install", (event) =>
	event.waitUntil(
		(async () => {
			const cache = await caches.open(cacheName);
			await cache.addAll(["/offline", "/icon-192.png"]);
		})()
	)
);
self.addEventListener("fetch", (event) => {
	if (
		event.request.mode !== "navigate" ||
		new URL(event.request.url).origin !== self.location.origin
	) {
		return;
	}
	event.respondWith(
		(async () => {
			try {
				return await fetch(event.request);
			} catch {
				const page = await caches.match("/offline");
				return new Response(page?.body ?? "Offline", {
					headers: { "Content-Type": "text/html; charset=utf-8" },
				});
			}
		})()
	);
});
