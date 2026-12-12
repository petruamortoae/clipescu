import { Profile } from "../../panou/profile";

export const metadata = { title: "Profil de clipper" };

export default async function PublicProfilePage({ params }: PageProps<"/clipper/[id]">) {
  const { id } = await params;
  return <Profile publicId={id} />;
}
