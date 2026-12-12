import { AuthForm } from "../auth-form";
import { returnPath } from "../return-path";

export const metadata = { title: "Autentificare" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <AuthForm mode="login" next={returnPath(next)} />;
}
