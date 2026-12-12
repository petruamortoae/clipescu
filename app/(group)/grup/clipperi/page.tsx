import type { Metadata } from "next";
import { ClippersPage } from "@/app/(company)/companie/_components/clippers-page";
import { getClippersOverview } from "@/lib/analytics/clippers";
import { requireGroup } from "../_lib/access";

export const metadata: Metadata = { title: "Clipperi" };

// P5.7 (shared PRD, section 25.2)
export default async function GroupClippersPage() {
  await requireGroup();
  return <ClippersPage {...await getClippersOverview(null)} description="Toți clipperii din platformă." />;
}
