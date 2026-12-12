import { StaffHeader } from "@/app/(company)/companie/_components/staff-header";
import { requireGroup } from "./_lib/access";

export default async function GroupLayout({ children }: LayoutProps<"/grup">) {
  const { profile } = await requireGroup();
  return (
    <>
      <StaffHeader
        label="Grup"
        home="/grup"
        name={profile.display_name}
        links={[
          { href: "/grup", label: "Panou" },
          { href: "/companie/analytics", label: "Analytics" },
          { href: "/grup/clipperi", label: "Clipperi" },
          { href: "/grup/jobs", label: "Joburi" },
          { href: "/grup/demo", label: "Demo" },
        ]}
      />
      {children}
    </>
  );
}
