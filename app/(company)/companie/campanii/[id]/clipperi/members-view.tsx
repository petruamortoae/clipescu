"use client";

import { Check, Users, X } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { AchievementRow } from "@/components/ui/achievement-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { count, percent } from "@/lib/analytics/labels";
import { listItem, MAX_ANIMATED_ITEMS } from "@/lib/motion/presets";
import { ClipperLink } from "../../../_components/clipper-drawer";
import type { ClipperSummary } from "../../../_lib/clippers";
import { useLiveRefresh } from "../../../_lib/use-live-refresh";
import { setMemberStatus, type MemberChange } from "./actions";

export type Member = ClipperSummary & { requested: boolean; note: string | null };

const LEVEL_ORDER = ["Bronz", "Argint", "Aur", "Platina"];
const SORTS = {
  score: { label: "Scor superfan", value: (one: Member) => one.score ?? -1 },
  level: { label: "Nivel", value: (one: Member) => LEVEL_ORDER.indexOf(one.level) },
  achievements: { label: "Achievements", value: (one: Member) => one.achievements.length },
};
type Sort = keyof typeof SORTS;

type MembersViewProps = { campaignId: string; requiresApproval: boolean; members: Member[] };

export function MembersView({ campaignId, requiresApproval, members }: MembersViewProps) {
  useLiveRefresh("campaign_members", `campaign_id=eq.${campaignId}`);
  const [sort, setSort] = useState<Sort>("score");
  const sortId = useId();
  const sorted = [...members].sort(
    (a, b) =>
      SORTS[sort].value(b) - SORTS[sort].value(a) ||
      SORTS.score.value(b) - SORTS.score.value(a) ||
      a.name.localeCompare(b.name, "ro"),
  );
  const requests = sorted.filter(({ requested }) => requested);
  const accepted = sorted.filter(({ requested }) => !requested);

  return (
    <Tabs defaultValue={requiresApproval || requests.length ? "cereri" : "acceptati"}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <TabsList>
          <TabsTrigger value="cereri">Cereri ({requests.length})</TabsTrigger>
          <TabsTrigger value="acceptati">Acceptați ({accepted.length})</TabsTrigger>
        </TabsList>
        <div className="flex items-center gap-3 text-sm">
          <label htmlFor={sortId} className="text-muted">
            Sortează după
          </label>
          <select
            id={sortId}
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            className="h-11 rounded-xl border border-border bg-bg px-3"
          >
            {Object.entries(SORTS).map(([key, { label }]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <TabsContent value="cereri">
        <MemberList
          campaignId={campaignId}
          members={requests}
          empty={
            requiresApproval
              ? "Nicio cerere acum. Apar aici singure."
              : "Campania e deschisă: oricine intră direct, fără cerere."
          }
        />
      </TabsContent>
      <TabsContent value="acceptati">
        <MemberList campaignId={campaignId} members={accepted} empty="Niciun clipper în campanie încă." />
      </TabsContent>
    </Tabs>
  );
}

type MemberListProps = { campaignId: string; members: Member[]; empty: string };

function MemberList({ campaignId, members, empty }: MemberListProps) {
  if (members.length === 0) return <EmptyState icon={Users} title={empty} />;
  return (
    <ul className="flex flex-col gap-4">
      {members.map((member, index) => (
        <motion.li
          key={member.id}
          layout={index < MAX_ANIMATED_ITEMS ? "position" : false}
          variants={listItem}
          initial={index < MAX_ANIMATED_ITEMS ? "hidden" : false}
          animate="show"
          className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5"
        >
          <MemberRow campaignId={campaignId} member={member} />
        </motion.li>
      ))}
    </ul>
  );
}

function MemberRow({ campaignId, member }: { campaignId: string; member: Member }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  async function change(from: MemberChange["from"], to: MemberChange["to"]): Promise<boolean> {
    const { error } = await setMemberStatus({ campaignId, clipperId: member.id, from, to }).catch(
      () => ({ error: "Nu am putut salva. Verifică conexiunea." }),
    );
    if (error) toast.error(error);
    router.refresh();
    return !error;
  }
  const decide = (to: "accepted" | "rejected") =>
    startTransition(async () => {
      if (!(await change("requested", to))) return;
      toast.success(
        to === "accepted" ? `${member.name} e în campanie.` : `Ai respins cererea: ${member.name}.`,
        { action: { label: "Anulează", onClick: () => void change(to, "requested") } },
      );
    });

  const facts = [
    { label: "Scor superfan", value: member.score === null ? "–" : count(member.score) },
    { label: "Vizualizări", value: count(member.views) },
    { label: "Din prima", value: member.firstPass === null ? "–" : percent(member.firstPass) },
    { label: "Achievements", value: count(member.achievements.length) },
  ];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-3 text-lg">
          <ClipperLink id={member.id} name={member.name} />
          <Badge variant={member.level === "Bronz" ? "neutral" : "accent"}>{member.level}</Badge>
          <AchievementRow achievements={member.achievements} />
        </div>
        {member.requested && (
          <div className="flex gap-3">
            <Button disabled={pending} onClick={() => decide("accepted")}>
              <Check aria-hidden />
              Acceptă
            </Button>
            <Button variant="secondary" disabled={pending} onClick={() => decide("rejected")}>
              <X aria-hidden />
              Respinge
            </Button>
          </div>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {facts.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-lg font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {member.note && <p className="wrap-anywhere">„{member.note}”</p>}
    </>
  );
}
