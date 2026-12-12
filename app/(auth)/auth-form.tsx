"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowRight, Clapperboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { authenticate } from "./actions";
import { withReturn } from "./return-path";

type Props = {
  mode: "login" | "signup"; next?: string | null;
  /** The ranking name of the QR guest who is signing up: the account is kept, not created again. */
  guestName?: string | null;
};

export function AuthForm({ mode, next = null, guestName = null }: Props) {
  const signup = mode === "signup";
  const [state, submit, pending] = useActionState(authenticate.bind(null, mode), {});
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  // Controlled, so a failed attempt does not wipe what was typed.
  const [password, setPassword] = useState("");
  const title = guestName ? "Păstrează-ți punctele" : signup ? "Creează un cont" : "Autentificare";

  return (
    <main className="mx-auto flex w-full min-h-[85svh] max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Link href="/" className="inline-flex items-center gap-2 self-center text-xl font-bold">
        <Clapperboard className="text-primary" aria-hidden /> Clipescu
      </Link>
      <Card className="gap-6 p-6 sm:p-8">
        <PageHeader title={title} className="[&_h1]:sm:text-4xl"
          description={guestName
            ? "Adaugă un e-mail și o parolă. Rămâi " + guestName + ", cu aceleași puncte și același loc în clasament."
            : signup
            ? "Alege cum vei apărea în clasamentul campaniilor."
            : "Intră în cont pentru a participa la campanii."} />
        <form action={submit} className="space-y-4" noValidate>
          {next && <input type="hidden" name="next" value={next} />}
          {signup && !guestName && (
            <label className="block space-y-2 text-sm font-medium">
              <span>Nume afișat</span>
              <Input name="displayName" autoComplete="nickname" value={name} required minLength={2} maxLength={40}
                onChange={(event) => setName(event.target.value)} className="h-12 text-base"
                aria-invalid={!!state.errors?.displayName} aria-describedby="name-error" />
              <span id="name-error" role="alert" className="block text-danger">{state.errors?.displayName?.[0]}</span>
            </label>
          )}
          <label className="block space-y-2 text-sm font-medium">
            <span>Adresă de e-mail</span>
            <Input name="email" type="email" autoComplete="email" autoCapitalize="none" required
              value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 text-base"
              aria-invalid={!!state.errors?.email} aria-describedby="email-error" />
            <span id="email-error" role="alert" className="block text-danger">{state.errors?.email?.[0]}</span>
          </label>
          <label className="block space-y-2 text-sm font-medium">
            <span>Parolă</span>
            <Input type="password" name="password" autoComplete={signup ? "new-password" : "current-password"}
              required minLength={signup ? 6 : undefined} className="h-12 text-base"
              value={password} onChange={(event) => setPassword(event.target.value)}
              aria-invalid={!!state.errors?.password}
              aria-describedby={signup ? "password-hint password-error" : "password-error"} />
            {signup && !state.errors?.password && <span id="password-hint" className="block text-muted">Cel puțin 6 caractere</span>}
            <span id="password-error" role="alert" className="block text-danger">{state.errors?.password?.[0]}</span>
          </label>
          {state.message && <p role="alert" className="text-sm text-danger">{state.message}</p>}
          {state.notice && <p role="status" className="text-sm font-medium">{state.notice}</p>}
          <Button className="h-12 w-full" type="submit" disabled={pending}>
            {pending ? "Se verifică…" : guestName ? "Păstrează punctele" : signup ? "Creează contul" : "Intră în cont"}
            <ArrowRight size={18} aria-hidden />
          </Button>
        </form>
        <p className="text-center text-sm text-muted">
          {signup ? "Ai deja un cont?" : "Nu ai cont?"}{" "}
          <Link className="font-medium text-primary" href={withReturn(signup ? "/login" : "/inregistrare", next)}>
            {signup ? "Autentifică-te" : "Înregistrează-te"}
          </Link>
        </p>
      </Card>
      <Link className="self-center text-sm text-muted hover:text-text" href="/campanii">Vezi campaniile active</Link>
    </main>
  );
}
