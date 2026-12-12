import { StaffHeader } from "./_components/staff-header";
import { requireStaff } from "./_lib/access";

export default async function CompanyLayout({ children }: LayoutProps<"/companie">) {
  const { profile } = await requireStaff();
  const group = profile.role === "group_admin";

  return (
    <>
      <StaffHeader
        label="Companie"
        home={group ? "/grup" : "/companie"}
        name={profile.display_name}
        links={[
          ...(group ? [{ href: "/grup", label: "Grup" }] : []),
          { href: "/companie", label: "Campanii" },
          { href: "/companie/verificare", label: "Verificare" },
          { href: "/companie/analytics", label: "Analytics" },
        ]}
      />
      {children}
    </>
  );
}
