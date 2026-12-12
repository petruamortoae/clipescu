import { CompanyHeader } from "./_components/company-header";
import { requireStaff } from "./_lib/access";

export default async function CompanyLayout({ children }: LayoutProps<"/companie">) {
  const { profile } = await requireStaff();
  return (
    <>
      <CompanyHeader role={profile.role} name={profile.display_name} />
      {children}
    </>
  );
}
