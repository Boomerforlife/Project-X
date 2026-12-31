import Link from "next/link";
import { GoogleMark } from "@/components/brand/GoogleMark";
import { TabbyMascot } from "@/components/mascot/TabbyMascot";
import { PixelFire } from "@/components/updates/PixelFire";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import type { SigninFeature } from "@/lib/promo/controller";
import { routes } from "@/lib/routes";
import "./signin.css";

/** Why an account is needed, in the words of the button that was pressed. */
export const FEATURE_REASON: Record<SigninFeature, string> = {
  bookmark: "Bookmarks live on your account. Sign in and this question is saved for you.",
  practise: "Practice sessions are saved to an account. Sign in and you'll be right back here.",
  paper: "Your score and every answer are kept on your account. Sign in to start this paper.",
  pattern: "Practising a pattern needs an account. Sign in and you'll be right back here.",
  plan: "A study plan is built from your own results, so it needs an account. The diagnostic is free; plans are part of Plus.",
};

/** Only what a free account really gets (docs/FEATURE_GATING.md). The mistake notebook is Plus, so it is not here. */
export const FREE_BENEFITS = [
  "Bookmark the questions you want to come back to",
  "Keep your practice, progress and streak",
  "Return to your learning history on any device",
  "Build a study routine with a daily goal",
];

export function SigninDialogBody({
  feature,
  returnTo,
  google,
  onGoogle,
  onMethod,
  onClose,
  onLeave = onClose,
  gate,
  busy,
  error,
}: {
  feature: SigninFeature | null;
  returnTo: string | null;
  google: boolean;
  onGoogle: () => void;
  onMethod: (method: "email" | "login") => void;
  onClose: () => void;
  /** Following a link out of the window: close it without also going on to the next question. */
  onLeave?: () => void;
  /** Put in the visitor's way: say what is at stake. */
  gate?: { via: "next" | "page"; answered: number };
  busy: boolean;
  error: string;
}) {
  return (
    <div className="signin__grid">
      <SaveSlot answered={gate?.answered ?? 0} />
      <div className="signin__content">
        <button type="button" className="signin__x" onClick={onClose} aria-label="Close">
          <Icon name="x" className="size-5" />
        </button>
        <h2 id="signin-title" className="signin__title">
          {!gate ? "Your progress deserves to be saved." : gate.answered > 0 ? `${gate.answered} answered. 0 saved.` : "Don't lose your place."}
        </h2>
        {feature && <p className="signin__reason">{FEATURE_REASON[feature]}</p>}
        <p id="signin-desc" className="mt-3 text-sm text-fg-muted">
          Create a free account to keep your practice, bookmarks and progress together. Pick up where you left off.
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          {FREE_BENEFITS.map((b) => (
            <li key={b} className="flex gap-2.5">
              <PixelIcon name="check" className="mt-0.5 size-4 shrink-0 text-ok" />
              <span>{b}</span>
            </li>
          ))}
        </ul>

        <div className="mt-6 grid gap-2.5">
          {google && (
            <Button size="lg" className="signin__primary w-full" disabled={busy} onClick={onGoogle} autoFocus>
              <GoogleMark /> Continue with Google
            </Button>
          )}
          <ButtonLink
            href={routes.signup(returnTo)}
            size="lg"
            variant={google ? "secondary" : "primary"}
            className="signin__primary w-full"
            onClick={() => onMethod("email")}
          >
            Continue with email
          </ButtonLink>
          <Button variant="ghost" onClick={onClose}>
            {gate?.via === "next" ? "Maybe later — next question" : "Maybe later — continue practising"}
          </Button>
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-bad/50 bg-bad/5 p-3 text-sm">
            {error}
          </p>
        )}
        <p className="mt-4 text-center text-xs text-fg-muted">
          Already have an account?{" "}
          <Link href={routes.login(returnTo)} className="text-fg underline underline-offset-4" onClick={() => onMethod("login")}>
            Log in
          </Link>
          . By signing in you agree to the{" "}
          <Link href="/terms/" className="underline underline-offset-4" onClick={onLeave}>
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy/" className="underline underline-offset-4" onClick={onLeave}>
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

/** A save slot on fire, waiting to be written: the rows fill in while the pointer or focus is on a sign-in button. */
function SaveSlot({ answered }: { answered: number }) {
  return (
    <div className="signin__screen" aria-hidden>
      <PixelFire className="signin__fire" colour="blaze" rows={50} cell={5} reach={1.6} sparks={16} />
      <div className="signin__cartwrap">
        <TabbyMascot state="curious" className="signin__cat" />
        <div className="signin__cart pixel-corners">
          <p className="signin__slot">Save slot 1</p>
          {["Answers", "Bookmarks", "Streak"].map((row, i) => (
            <div key={row} className="signin__row" style={{ "--i": i } as React.CSSProperties}>
              <span>{i === 0 && answered > 0 ? `Answers ${answered}` : row}</span>
              <span className="signin__bar" />
            </div>
          ))}
          <p className="signin__status">
            <span className="signin__unsaved">Not saved yet</span>
            <span className="signin__ready">Ready to save</span>
          </p>
        </div>
      </div>
    </div>
  );
}
