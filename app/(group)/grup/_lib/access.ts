import { redirect } from "next/navigation";
import { requireStaff } from "@/app/(company)/companie/_lib/access";
import { homeForRole } from "@/lib/supabase/roles";

/** The signed-in group admin. Company users go back to their own pages. */
export async function requireGroup() {
  const staff = await requireStaff();
  if (staff.profile.role !== "group_admin") redirect(homeForRole(staff.profile.role));
  return staff;
}
