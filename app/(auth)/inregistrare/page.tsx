import { AuthForm } from "../auth-form";

export const metadata = { title: "Înregistrare" };

export default function SignUpPage() {
  return <AuthForm mode="signup" />;
}
