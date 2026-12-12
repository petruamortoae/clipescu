import { z } from "zod";

const MAX_POINTS = 10_000;

const points = `Punctele sunt un număr întreg între 0 și ${MAX_POINTS.toLocaleString("ro-RO")}.`;

export const campaignSchema = z.object({
  campaignId: z.uuid(),
  points: z.number(points).int(points).min(0, points).max(MAX_POINTS, points),
  requiresApproval: z.boolean(),
  allowsOriginal: z.boolean(),
  launch: z.boolean(),
});

export type CampaignInput = z.infer<typeof campaignSchema>;
