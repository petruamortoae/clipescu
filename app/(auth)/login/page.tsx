import { AuthForm } from "../auth-form";

export const metadata = { title: "Autentificare" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
