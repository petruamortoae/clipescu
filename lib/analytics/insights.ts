import { z } from "zod";
import type { Json } from "@/types/database";

/** Shape of `artist_insights.summary`. Written by the worker, read by the pages. */
const insightsSchema = z.object({
  /** One sentence for the compare page. */
  line: z.string(),
  bullets: z.array(z.object({ title: z.string(), text: z.string() })),
  themes: z.array(z.object({ title: z.string(), count: z.number(), example: z.string() })),
});
export type Insights = z.infer<typeof insightsSchema>;

/** Null when there is no brief yet. */
export function parseInsights(summary: Json | undefined): Insights | null {
  const parsed = insightsSchema.safeParse(summary);
  return parsed.success ? parsed.data : null;
}
