import { StaffHeader } from "./staff-header";

/** The header of the company pages. Clipper profiles show it too, when a company opens them. */
export function CompanyHeader({ role, name }: { role: string; name: string }) {
  const group = role === "group_admin";
  return (
    <StaffHeader
      label="Companie"
      home={group ? "/grup" : "/companie"}
      name={name}
      links={[
        ...(group ? [{ href: "/grup", label: "Grup" }] : []),
        { href: "/companie", label: "Campanii" },
        { href: "/companie/verificare", label: "Verificare" },
        { href: "/companie/analytics", label: "Analytics" },
        { href: group ? "/grup/clipperi" : "/companie/clipperi", label: "Clipperi" },
      ]}
    />
  );
}
