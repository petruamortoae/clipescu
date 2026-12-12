import type { Enums } from "@/types/database";

export type Role = Enums<"role_t">;

const HOME: Record<Role, string> = {
  clipper: "/campanii",
  company: "/companie",
  group_admin: "/grup",
};

/** Landing page after login (R1.9). */
export function homeForRole(role: Role): string {
  return HOME[role];
}

/** Areas that need a role. Everything else is public (section 2). */
const AREAS: { prefix: string; roles: Role[] }[] = [
  { prefix: "/companie", roles: ["company", "group_admin"] },
  { prefix: "/grup", roles: ["group_admin"] },
  { prefix: "/panou", roles: ["clipper"] },
  { prefix: "/recompense", roles: ["clipper"] },
];

/** Roles allowed on a path, or null when the path is public. */
export function rolesForPath(pathname: string): Role[] | null {
  const area = AREAS.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  return area?.roles ?? null;
}

/** Login and sign-up. Signed-in users are sent to their own area instead. */
export function isAuthPath(pathname: string): boolean {
  return pathname === "/login" || pathname === "/inregistrare";
}
