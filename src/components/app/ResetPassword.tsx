"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, inputClass } from "@/components/ui/Button";
import { PageSkeleton } from "@/components/ui/Primitives";
import { currentAuthUser, onAuthChange, sendPasswordReset, updatePassword } from "@/lib/auth/session";
import { PASSWORD_HINT, passwordProblem } from "@/lib/auth/password";

/**
 * Both halves of a password reset: ask for the email, and (after its link signs the student in) choose the new
 * password. The first half never says whether an account exists.
 */
export function ResetPassword() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    const read = () => void currentAuthUser().then((u) => live && setEmail(u?.email ?? null));
    read();
    // The session in the link is picked up a moment after the page loads.
    const off = onAuthChange(read);
    return () => {
      live = false;
      off();
    };
  }, []);
  if (email === undefined) return <PageSkeleton />;
  return (
    <div className="mx-auto w-full max-w-md flex-1 px-4 py-16 sm:px-6">
      {email ? <NewPassword email={email} /> : <AskEmail />}
    </div>
  );
}

function Problem({ children }: { children: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg border border-bad/50 bg-bad/5 p-3 text-sm">
      {children}
    </p>
  );
}

function AskEmail() {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  // Supabase puts a used or expired link's error in the URL fragment.
  const [expired] = useState(() => typeof window !== "undefined" && /error(_code)?=/.test(window.location.hash));
  return (
    <>
      <h1 className="text-3xl font-semibold">{sent ? "Check your email" : "Reset your password"}</h1>
      {sent ? (
        <p role="status" className="mt-4 rounded-xl border border-line bg-surface p-4 text-sm text-fg-soft">
          If {value.trim()} has an account, a link to choose a new password is on its way. It can take a few minutes; check spam too.
        </p>
      ) : (
        <>
          <p className="mt-2 text-fg-muted">{expired ? "That link has expired or was already used. Send yourself a new one." : "We'll email you a link to choose a new one."}</p>
          <form
            className="mt-8 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              const r = await sendPasswordReset(value.trim());
              setBusy(false);
              if (r.ok) setSent(true);
              else setError(r.message);
            }}
          >
            <label className="block text-sm">
              <span className="text-fg-muted">Email</span>
              <input type="email" required autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} className={inputClass("mt-1.5")} />
            </label>
            <Problem>{error}</Problem>
            <Button type="submit" size="lg" pixel className="w-full" disabled={busy}>
              {busy ? "Sending…" : "Send reset link"}
            </Button>
          </form>
        </>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login/" className="inline-flex min-h-11 items-center underline underline-offset-4">
          Back to log in
        </Link>
      </p>
    </>
  );
}

function NewPassword({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  if (done) {
    return (
      <>
        <h1 className="text-3xl font-semibold">Password changed</h1>
        <p role="status" className="mt-2 text-fg-muted">
          You are signed in. Use the new password next time.
        </p>
        <Link href="/dashboard/" className="pixel-corners mt-8 inline-flex h-12 w-full items-center justify-center bg-fg font-medium text-bg hover:bg-fg-soft">
          Go to Home
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-3xl font-semibold">Choose a new password</h1>
      <p className="mt-2 break-words text-fg-muted">For {email}</p>
      <form
        className="mt-8 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const problem = passwordProblem(password, email);
          if (problem) return setError(problem);
          setBusy(true);
          setError("");
          const r = await updatePassword(password);
          setBusy(false);
          if (r.ok) setDone(true);
          else setError(r.message);
        }}
      >
        <label className="block text-sm">
          <span className="text-fg-muted">New password</span>
          <input type="password" required minLength={8} maxLength={72} autoComplete="new-password" aria-describedby="new-password-hint" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass("mt-1.5")} />
          <span id="new-password-hint" className="mt-1 block text-xs text-fg-muted">
            {PASSWORD_HINT}
          </span>
        </label>
        <Problem>{error}</Problem>
        <Button type="submit" size="lg" pixel className="w-full" disabled={busy}>
          {busy ? "Saving…" : "Save password"}
        </Button>
      </form>
    </>
  );
}
