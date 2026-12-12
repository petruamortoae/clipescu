import { Suspense } from "react";
import { Lightbulb } from "lucide-react";
import { Card } from "@/components/ui/card";
import { getCampaignTips } from "./brief-data";

async function Tips({ campaignId, artist }: { campaignId: string; artist: string }) {
  const tips = await getCampaignTips(campaignId);
  // One tip alone is not a briefing.
  if (tips.length < 2) return null;
  return (
    <Card className="sm:p-6">
      <div className="flex items-center gap-3">
        <Lightbulb aria-hidden className="shrink-0 text-primary" />
        <div>
          <h2 className="text-xl font-bold">Ce merge la acest artist</h2>
          <p className="wrap-anywhere text-sm text-muted">Din clipurile postate până acum pentru {artist}.</p>
        </div>
      </div>
      <ol className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {tips.map(({ title, text }, index) => (
          <li key={index} className="grid grid-cols-[1.75rem_1fr] gap-2">
            <span aria-hidden className="text-lg font-bold text-primary tabular-nums">{index + 1}</span>
            <div className="min-w-0">
              <h3 className="wrap-anywhere font-semibold">{title}</h3>
              {text && <p className="wrap-anywhere text-sm text-muted">{text}</p>}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Streams in after the page: the campaign never waits for the briefing. */
export function BriefCard(props: { campaignId: string; artist: string }) {
  return <Suspense fallback={null}><Tips {...props} /></Suspense>;
}
