"use client";
import { useState } from "react";
import { CuetSyllabusImportBody, type CuetAdminSubject } from "@projectx/contracts";
import type { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { adminImportCuetSyllabus } from "@/lib/api/cuet";
import { Badge, ErrorBox, Field, OkBox, errText, fieldClass, parseJson, textareaClass, zodIssues } from "./ui";

type Result = Awaited<ReturnType<typeof adminImportCuetSyllabus>>;

const thisYear = new Date().getFullYear();
const UNITS_TEMPLATE = JSON.stringify(
  [
    { title: "Unit 1: Electric Charges and Fields", topics: ["Coulomb's law", "Gauss's law"] },
    { title: "Unit 2: Current Electricity", topics: ["Ohm's law", "Kirchhoff's rules"] },
  ],
  null,
  2,
);

export function SyllabusTab({ subjects, canWrite, onChanged }: { subjects: CuetAdminSubject[]; canWrite: boolean; onChanged: () => void }) {
  const [segment, setSegment] = useState("");
  const [label, setLabel] = useState(`CUET-UG-${thisYear + 1}`);
  const [officialYear, setOfficialYear] = useState(String(thisYear));
  const [targetYear, setTargetYear] = useState(String(thisYear + 1));
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceTitle, setSourceTitle] = useState("");
  const [verified, setVerified] = useState(false);
  const [makeCurrent, setMakeCurrent] = useState(true);
  const [notes, setNotes] = useState("");
  const [unitsText, setUnitsText] = useState(UNITS_TEMPLATE);
  const [errs, setErrs] = useState<string[]>([]);
  const [apiErr, setApiErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ subject: string; r: Result } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setApiErr(null);
    setResult(null);
    if (!segment) return setErrs(["Choose a subject."]);
    const units = parseJson(unitsText);
    if (!units.ok) return setErrs([`Units: ${units.error}`]);
    const parsed = CuetSyllabusImportBody.safeParse({
      label: label.trim(),
      official_year: Number(officialYear),
      target_year: Number(targetYear),
      source_url: sourceUrl.trim() || null,
      source_title: sourceTitle.trim() || null,
      verified,
      notes: notes.trim() || null,
      make_current: makeCurrent,
      units: units.value,
    });
    if (!parsed.success) return setErrs(zodIssues(parsed.error.issues));
    setErrs([]);
    setBusy(true);
    try {
      const body: z.infer<typeof CuetSyllabusImportBody> = parsed.data;
      const r = await adminImportCuetSyllabus(segment, body);
      setResult({ subject: segment, r });
      onChanged();
    } catch (x) {
      setApiErr(errText(x, "Syllabus import failed"));
    } finally {
      setBusy(false);
    }
  }

  const disabled = !canWrite;
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Card as="section" className="p-4 sm:p-5" aria-label="Syllabus import">
        <h2 className="text-sm font-semibold">Import a syllabus version</h2>
        <p className="mt-1 text-sm text-fg-muted">
          Units and topics are upserted by title. Units missing from this version are set inactive, never deleted. A syllabus whose target year is later than the
          official year is shown to students as provisional.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Subject">
            <select className={fieldClass} value={segment} onChange={(e) => setSegment(e.target.value)} disabled={disabled}>
              <option value="">Choose…</option>
              {subjects.map((s) => (
                <option key={s.segment} value={s.segment}>
                  {s.name} ({s.segment})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Label" hint="Capitals, digits, hyphens, e.g. CUET-UG-2027">
            <input className={fieldClass} value={label} onChange={(e) => setLabel(e.target.value)} disabled={disabled} />
          </Field>
          <Field label="Official year" hint="Year of the NTA document">
            <input className={fieldClass} inputMode="numeric" value={officialYear} onChange={(e) => setOfficialYear(e.target.value)} disabled={disabled} />
          </Field>
          <Field label="Target year" hint="Exam year this syllabus is used for">
            <input className={fieldClass} inputMode="numeric" value={targetYear} onChange={(e) => setTargetYear(e.target.value)} disabled={disabled} />
          </Field>
          <Field label="Source URL (https)">
            <input className={fieldClass} value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://..." disabled={disabled} />
          </Field>
          <Field label="Source title">
            <input className={fieldClass} value={sourceTitle} onChange={(e) => setSourceTitle(e.target.value)} disabled={disabled} />
          </Field>
          <div className="flex flex-col justify-end gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-[var(--fg)]" checked={verified} onChange={(e) => setVerified(e.target.checked)} disabled={disabled} />
              Verified against the official NTA document
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-[var(--fg)]" checked={makeCurrent} onChange={(e) => setMakeCurrent(e.target.checked)} disabled={disabled} />
              Make this the current syllabus
            </label>
          </div>
          <Field label="Notes (optional)" className="sm:col-span-2 lg:col-span-3">
            <textarea className={textareaClass} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={disabled} />
          </Field>
          <Field label={'Units JSON: [{ "title": string, "topics": string[] }]'} className="sm:col-span-2 lg:col-span-3">
            <textarea className={textareaClass} rows={12} value={unitsText} onChange={(e) => setUnitsText(e.target.value)} spellCheck={false} disabled={disabled} />
          </Field>
        </div>
        {errs.length > 0 && (
          <div className="mt-3">
            <ErrorBox>
              <p className="font-medium">Fix these before importing:</p>
              <ul className="mt-1 list-disc pl-5">
                {errs.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </ErrorBox>
          </div>
        )}
        {apiErr && (
          <div className="mt-3">
            <ErrorBox>{apiErr}</ErrorBox>
          </div>
        )}
        <div className="mt-4 flex items-center gap-3">
          <Button type="submit" size="sm" disabled={disabled || busy} aria-busy={busy}>
            {busy ? "Importing…" : "Import syllabus"}
          </Button>
          {disabled && <span className="text-xs text-fg-subtle">Needs the ADMIN role.</span>}
        </div>
      </Card>

      {result && (
        <OkBox>
          <p className="font-medium">
            Imported {result.r.label} for {result.subject} {result.r.provisional && <Badge tone="warn">Provisional</Badge>}
          </p>
          <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">
            <li>Units created: {result.r.units_created}</li>
            <li>Units updated: {result.r.units_updated}</li>
            <li>Units retired (set inactive): {result.r.units_retired}</li>
            <li>Topics created: {result.r.topics_created}</li>
          </ul>
        </OkBox>
      )}
    </form>
  );
}
