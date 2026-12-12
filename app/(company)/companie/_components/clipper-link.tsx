import Link from "next/link";

/** A clipper's name that opens the profile (section 25.2, instead of the drawer from P5.5). */
export function ClipperLink({ id, name }: { id: string; name: string }) {
  return (
    <Link href={"/clipper/" + id}
      className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline">{name}</Link>
  );
}
