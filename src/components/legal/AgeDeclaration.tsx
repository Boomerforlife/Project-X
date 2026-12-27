import Link from "next/link";
import { cn } from "@/lib/cn";

export type ConsentBasis = "ADULT" | "GUARDIAN";

const OPTIONS: [ConsentBasis, string][] = [
  ["ADULT", "I am 18 or over"],
  ["GUARDIAN", "I am under 18 and my parent or guardian has agreed to the Terms and the Privacy Policy"],
];

/** The declaration a new account makes once. It is what the student tells us, not a verified parental consent. */
export function AgeDeclaration({ value, onChange, missing }: { value: ConsentBasis | null; onChange: (v: ConsentBasis) => void; missing: boolean }) {
  return (
    <fieldset aria-describedby="age-note" className={cn("rounded-xl border p-5", missing ? "border-bad" : "border-line")}>
      <legend className="px-1 font-medium">Before you start</legend>
      <div className="space-y-1">
        {OPTIONS.map(([id, label]) => (
          <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="radio" name="age" required checked={value === id} onChange={() => onChange(id)} className="size-4 shrink-0 accent-[var(--fg)]" />
            {label}
          </label>
        ))}
      </div>
      <p id="age-note" className="mt-2 text-sm text-fg-muted">
        By continuing you agree to the{" "}
        <Link href="/terms/" target="_blank" className="text-fg underline underline-offset-4">
          Terms
        </Link>{" "}
        and confirm you have read the{" "}
        <Link href="/privacy/" target="_blank" className="text-fg underline underline-offset-4">
          Privacy Policy
        </Link>
        .
      </p>
      {missing && (
        <p role="alert" className="mt-2 text-sm text-bad">
          Choose one of the two to continue.
        </p>
      )}
    </fieldset>
  );
}
