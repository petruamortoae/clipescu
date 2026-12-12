"use client";

import { AchievementIcon } from "@/components/ui/achievement-icon";
import { Badge } from "@/components/ui/badge";
import { CATALOGUE, isTrophy, TIERS } from "@/lib/achievements/catalogue";
import { count, countOf, percent, PLATFORMS } from "@/lib/analytics/labels";
import { loadClipperProfile, type ClipperProfile } from "../_lib/clipper-profile";
import { DetailLink } from "./detail-drawer";

const day = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Bucharest",
});

/** A clipper's name that opens the profile (P5.5). */
export function ClipperLink({ id, name }: { id: string; name: string }) {
  return (
    <DetailLink
      title={name}
      description="Clipper. Cifre din toate campaniile."
      load={() => loadClipperProfile(id)}
      failed="Nu am putut deschide profilul. Încearcă din nou."
    >
      {(profile) => <Profile profile={profile} />}
    </DetailLink>
  );
}

function Profile({ profile }: { profile: ClipperProfile }) {
  const facts = [
    { label: "Scor superfan", value: profile.score === null ? "–" : count(profile.score) },
    { label: "Vizualizări verificate", value: count(profile.views) },
    { label: "Clipuri aprobate", value: count(profile.clips) },
    { label: "Aprobate din prima", value: profile.firstPass === null ? "–" : percent(profile.firstPass) },
  ];
  return (
    <>
      <Badge variant="accent">Nivel {profile.level}</Badge>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-border py-5">
        {facts.map(({ label, value }) => (
          <div key={label} className="flex flex-col">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">Cele mai bune clipuri la tine</h3>
        {profile.best.length === 0 ? (
          <p className="text-sm text-muted">Nu are încă un clip în campaniile tale.</p>
        ) : (
          <ol className="flex flex-col divide-y divide-border">
            {profile.best.map((clip) => (
              <li key={clip.id} className="grid grid-cols-[3rem_1fr] items-center gap-3 py-3">
                <span className="text-2xl font-bold text-primary tabular-nums">{count(clip.score)}</span>
                <div className="min-w-0">
                  <p className="font-medium">{clip.title}</p>
                  <p className="text-sm text-muted">
                    {clip.campaign}, {PLATFORMS[clip.platform]}, {countOf(clip.views, "vizualizări")}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">Achievements</h3>
        {profile.achievements.length === 0 ? (
          <p className="text-sm text-muted">Niciunul deblocat încă.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {profile.achievements.map(({ code, tier, unlockedAt }) => isTrophy(code) && (
              <li key={code} className="flex items-center gap-3 py-3">
                <AchievementIcon code={code} tier={tier} plain className="size-12" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{CATALOGUE[code].title}</p>
                  <p className="text-sm font-medium" style={{ color: TIERS[tier].color }}>{TIERS[tier].name}</p>
                </div>
                {unlockedAt && (
                  <time dateTime={unlockedAt} className="shrink-0 text-sm text-muted">
                    {day.format(new Date(unlockedAt))}
                  </time>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
