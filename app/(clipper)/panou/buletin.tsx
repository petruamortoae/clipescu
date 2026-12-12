import Image from "next/image";
import { AchievementIcon } from "@/components/ui/achievement-icon";
import { CountUp } from "@/components/ui/count-up";
import { count } from "@/lib/analytics/labels";
import { handleOf, initialsOf } from "@/lib/buletin/identity";
import { levelName } from "@/lib/points/rules";
import { cn } from "@/lib/utils";
import type { ProfileData } from "./profile-data";

const CORNERS = ["top-0 left-0 border-t-[6px] border-l-[6px]", "top-0 right-0 border-t-[6px] border-r-[6px]",
  "bottom-0 left-0 border-b-[6px] border-l-[6px]", "right-0 bottom-0 border-r-[6px] border-b-[6px]"];
const TICKS = Array.from({ length: 11 }, (_, index) => 3 + index * 99.4);

/** The identity of a clipper, as on the "Clipper ID" card of docs/Buletinul-Clipperului. */
export function Buletin({ profile }: { profile: ProfileData }) {
  const { name, avatar, bio, rank, featured, totals: { level, points, score, approved } } = profile;
  const handle = handleOf(name);
  const mark = 3 + Math.min(100, Math.max(0, level.percent)) * 9.94;
  return (
    <section aria-label="Buletinul Clipperului" className="overflow-hidden rounded-card bg-primary p-5 text-on-primary sm:p-8">
      <header className="flex items-center justify-between gap-4 border-b-4 border-on-primary pb-4">
        <p className="flex items-center gap-2 text-3xl leading-none font-black tracking-tight sm:text-4xl">
          clipescu
          <svg viewBox="0 0 40 40" aria-hidden className="size-[0.8em]" fill="currentColor">
            <path d="M0 0h12v6H6v6H0zM28 0h12v12h-6V6h-6zM0 28h6v6h6v6H0zM34 28h6v12H28v-6h6zM14 8v24l20-12z" />
          </svg>
        </p>
        <p className="text-right text-sm leading-none font-black uppercase sm:text-xl">Buletinul<br />Clipperului</p>
      </header>

      <div className="grid items-center gap-8 pt-8 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] lg:gap-12">
        <div className="relative mx-auto aspect-square w-full max-w-84 p-[10%]">
          <span aria-hidden className="absolute inset-0 [mask-image:radial-gradient(circle,black_50%,transparent_71%)] bg-[radial-gradient(circle,var(--color-accent)_36%,transparent_38%)] bg-[length:13px_13px]" />
          {CORNERS.map((corner) => <span key={corner} aria-hidden className={cn("absolute size-[13%] border-on-primary", corner)} />)}
          <span className="relative grid size-full place-items-center overflow-hidden rounded-full border-4 border-on-primary bg-bg shadow-[0.6rem_0.6rem_0_var(--color-accent)]">
            {avatar ? <Image src={avatar} alt="" width={512} height={512} priority className="size-full object-cover" />
              : <span aria-hidden className="text-7xl font-black text-primary">{initialsOf(name)}</span>}
          </span>
        </div>

        <div className="@container min-w-0 space-y-6">
          <div className="space-y-2 text-center lg:text-left">
            {/* One line at any length: the size follows the number of letters. */}
            <h2 className="leading-none font-black tracking-tight whitespace-nowrap"
              style={{ fontSize: `clamp(1rem, ${(100 / (handle.length * 0.6)).toFixed(2)}cqw, 6.5rem)` }}>
              <span className="sr-only">{name}, </span>{handle}
            </h2>
            {bio && <p className="max-w-prose font-medium wrap-anywhere">{bio}</p>}
          </div>

          <div className="grid grid-cols-2 divide-x-4 divide-on-primary text-center">
            <p className="flex flex-col px-2">
              <strong className="text-[clamp(2rem,9vw,4.25rem)] leading-none font-black tabular-nums"><CountUp value={points} /></strong>
              <span className="mt-1 text-sm font-black uppercase sm:text-base">Puncte</span>
            </p>
            <p className="flex flex-col px-2">
              <strong className="text-[clamp(2rem,9vw,4.25rem)] leading-none font-black tabular-nums">{rank === null ? "–" : "#" + rank}</strong>
              <span className="mt-1 text-sm font-black uppercase sm:text-base">Clasament general</span>
            </p>
          </div>

          <div className="grid min-h-28 place-items-center bg-bg px-4 py-5 sm:min-h-36">
            {featured.length ? (
              <ul aria-label="Achievements alese" className="flex w-full items-center justify-around gap-3">
                {featured.map(({ code, tier }) => (
                  <li key={code} className="flex"><AchievementIcon code={code} tier={tier} large className="size-20 sm:size-28" /></li>
                ))}
              </ul>
            ) : <p className="font-black text-primary uppercase">Primul trofeu e pe drum</p>}
          </div>

          <div className="space-y-2">
            <svg viewBox="0 0 1000 92" role="img" className="w-full"
              aria-label={`Nivelul ${levelName(level.level)}, ${Math.round(level.percent)}% din drumul spre nivelul următor`}>
              <path d={"M0 66H1000" + TICKS.map((x) => `M${x} 48V84`).join("")} stroke="currentColor" strokeWidth="5" fill="none" />
              <g transform={`translate(${mark})`} className="fill-accent">
                <rect x="-5" y="38" width="10" height="52" />
                <path d="M-18 2V32L24 17Z" />
              </g>
            </svg>
            <p className="flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm font-bold">
              <span>{levelName(level.level)} · {level.next ? `încă ${count(level.remaining)} pct. până la ${levelName(level.next)}` : "nivelul maxim"}</span>
              <span>Scor superfan {approved ? count(score, 1) : "–"} / 100</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
