import { z } from "zod";
export const categories = [
	"Just a thought",
	"A little win",
	"A challenge",
	"A realization",
	"A milestone",
] as const;
const note = z.string().max(12_000);
export const memorySchema = z
	.strictObject({
		id: z.string().min(1),
		createdAt: z.iso.datetime(),
		date: z.iso.date(),
		goalId: z.string(),
		category: z.enum(categories),
		text: note,
		need: note,
		photoId: z.string().min(1).optional(),
		alt: z.string().max(300),
		lookingBack: z.array(
			z.strictObject({
				id: z.string().min(1),
				date: z.iso.date(),
				text: note.refine((t) => !!t.trim()),
			})
		),
	})
	.refine((m) => Boolean(m.photoId || m.text.trim() || m.need.trim()))
	.refine((m) => m.category === "A challenge" || !m.need);
export type Memory = z.infer<typeof memorySchema>;
export interface EventRow {
	actionId: string;
	activeAfter: number | null;
	destination: string | null;
	destinationTitle: string | null;
	goalId: string;
	kind: string;
	occurred: string;
	previous: string | null;
	sequence: number;
	title: string | null;
	value: string | null;
}
export const preview = (memory: Memory) => {
	if (memory.category === "A challenge") {
		return "Private · Open to read";
	}
	return memory.text || memory.alt || "Photo";
};
export const replaceMemory = (entries: Memory[], entry: Memory) =>
	entries.some((m) => m.id === entry.id)
		? entries.map((m) => (m.id === entry.id ? entry : m))
		: [entry, ...entries];
