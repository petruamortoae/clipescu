import { AuthForm } from "../auth-form";
import { returnPath } from "../return-path";

export const metadata = { title: "Înregistrare" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <AuthForm mode="signup" next={returnPath(next)} />;
}
