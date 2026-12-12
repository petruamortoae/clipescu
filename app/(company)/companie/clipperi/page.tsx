import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getClippersOverview } from "@/lib/analytics/clippers";
import { ClippersPage } from "../_components/clippers-page";
import { companyScope, requireStaff } from "../_lib/access";

export const metadata: Metadata = { title: "Clipperi" };

// P5.7 (shared PRD, section 25.2)
export default async function CompanyClippersPage() {
  const scope = companyScope((await requireStaff()).profile);
  if (scope === null) redirect("/grup/clipperi");
  return (
    <ClippersPage {...await getClippersOverview(scope)}
      description="Cei înscriși în campaniile tale sau care au aplicat. Punctele și trofeele vin din toate campaniile lor." />
  );
}
