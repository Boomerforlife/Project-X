"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CuetQuestionImportBody, type CuetAdminSubject, type CuetQuestionImportResult, type CuetSubjectDetail } from "@projectx/contracts";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { adminImportCuetQuestions, cuetSubject } from "@/lib/api/cuet";
import { reviewDraftsHref } from "./SubjectsTab";
import { Badge, ErrorBox, Field, OkBox, errText, fieldClass, parseJson, textareaClass, zodIssues } from "./ui";

const TEMPLATE = JSON.stringify(
  [
    {
      unit: "unit-segment-from-the-list-above",
      topic: "optional-topic-segment",
      difficulty: "MEDIUM",
      stem: "A body of mass $m$ moves with speed $v$. Its kinetic energy is:",
      options: ["$\\tfrac{1}{2}mv^2$", "$mv$", "$mv^2$", "$2mv$"],
      correct: "A",
      explanation: ["Kinetic energy is $K = \\tfrac{1}{2}mv^2$.", "So option A."],
      origin: "EDITORIAL",
      access_tier: "FREE",
    },
  ],
  null,
  2,
);

const STATUS_TONE = { CREATED: "ok", VALID: "ok", DUPLICATE: "warn", INVALID: "bad" } as const;

export function QuestionsTab({ subjects, canWrite, onChanged }: { subjects: CuetAdminSubject[]; canWrite: boolean; onChanged: () => void }) {
  const [segment, setSegment] = useState("");
  const [text, setText] = useState("");
  const [detail, setDetail] = useState<CuetSubjectDetail | null>(null);
  const [detailErr, setDetailErr] = useState<string | null>(null);
  const [errs, setErrs] = useState<string[]>([]);
  const [apiErr, setApiErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<"dry" | "import" | null>(null);
  const [dry, setDry] = useState<{ text: string; segment: string; items: unknown[]; res: CuetQuestionImportResult } | null>(null);
  const [done, setDone] = useState<{ segment: string; res: CuetQuestionImportResult } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!segment) return;
    let live = true;
    cuetSubject(segment)
      .then((r) => {
        if (!live) return;
        setDetail(r.data);
        setDetailErr(null);
      })
      .catch((e) => {
        if (!live) return;
        setDetail(null);
        setDetailErr(errText(e, "Could not load the subject's units"));
      });
    return () => {
      live = false;
    };
  }, [segment]);

  const shownDetail = detail && detail.segment === segment ? detail : null;
  const validCount = useMemo(() => (dry ? dry.res.items.filter((i) => i.status === "VALID").length : 0), [dry]);
  const dryCurrent = dry && dry.text === text && dry.segment === segment;

  function build(dryRun: boolean, only?: unknown[]) {
    if (!segment) return { error: ["Choose a subject."] };
    const parsedJson = parseJson(text);
    if (!parsedJson.ok) return { error: [parsedJson.error] };
    if (!Array.isArray(parsedJson.value)) return { error: ["The JSON must be an array of question items."] };
    const parsed = CuetQuestionImportBody.safeParse({ subject: segment, dry_run: dryRun, items: only ?? parsedJson.value });
    if (!parsed.success) return { error: zodIssues(parsed.error.issues) };
    return { body: parsed.data, items: parsedJson.value };
  }

  async function validate() {
    setApiErr(null);
    setDone(null);
    const b = build(true);
    if (!b.body) return setErrs(b.error ?? []);
    setErrs([]);
    setBusy("dry");
    try {
      const res = await adminImportCuetQuestions(b.body);
      setDry({ text, segment, items: b.items ?? [], res });
    } catch (x) {
      setApiErr(errText(x, "Validation failed"));
    } finally {
      setBusy(null);
    }
  }

  async function doImport() {
    if (!dry || !dryCurrent) return;
    // Only the items the dry run accepted; duplicates and invalid items stay out.
    const valid = dry.res.items.filter((i) => i.status === "VALID").map((i) => dry.items[i.index]);
    const b = build(false, valid);
    if (!b.body) return setErrs(b.error ?? []);
    setErrs([]);
    setApiErr(null);
    setBusy("import");
    try {
      const res = await adminImportCuetQuestions(b.body);
      setDone({ segment, res });
      setDry(null);
      onChanged();
    } catch (x) {
      setApiErr(errText(x, "Import failed"));
    } finally {
      setBusy(null);
    }
  }

  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText(TEMPLATE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setText(TEMPLATE);
    }
  }

  const disabled = !canWrite;
  return (
    <div className="space-y-4">
      <Card as="section" className="p-4 sm:p-5" aria-label="Question import">
        <h2 className="text-sm font-semibold">Import questions as drafts</h2>
        <p className="mt-1 text-sm text-fg-muted">
          Imported questions are created as drafts marked human review required, with a pending solution. They go live only through the review queue: approve the
          solution (human verified), then publish. Always run the dry run first.
        </p>
        <ul className="mt-2 list-disc pl-5 text-sm text-fg-muted">
          <li>EDITORIAL: questions your team wrote.</li>
          <li>AI_GENERATED: always shown to students as AI-generated; needs human verification like everything else.</li>
          <li>PYQ: needs a year and an approved, reuse-permitted source (source_code). NTA is not approved today, so PYQ import is refused.</li>
          <li>Up to 200 items per import; 2 to 5 options; correct is a letter (A to E).</li>
        </ul>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Subject">
            <select
              className={fieldClass}
              value={segment}
              onChange={(e) => {
                setSegment(e.target.value);
                setDry(null);
              }}
              disabled={disabled}
            >
              <option value="">Choose…</option>
              {subjects.map((s) => (
                <option key={s.segment} value={s.segment}>
                  {s.name} ({s.segment})
                </option>
              ))}
            </select>
          </Field>
          <div className="text-sm">
            <p className="text-fg-muted">Valid unit and topic segments</p>
            {!segment ? (
              <p className="mt-1 text-fg-subtle">Choose a subject to see them.</p>
            ) : detailErr ? (
              <p className="mt-1 text-bad" role="alert">
                {detailErr}
              </p>
            ) : !shownDetail ? (
              <p className="mt-1 text-fg-subtle">Loading…</p>
            ) : shownDetail.units.length === 0 ? (
              <p className="mt-1 text-fg-subtle">No units yet. Import a syllabus first.</p>
            ) : (
              <ul className="mt-1 max-h-44 overflow-y-auto rounded-md border border-line p-2 text-xs">
                {shownDetail.units.map((u) => (
                  <li key={u.segment} className="py-0.5">
                    <code className="font-mono">{u.segment}</code> <span className="text-fg-muted">{u.name}</span>
                    {u.topics.length > 0 && (
                      <div className="pl-3 text-fg-subtle">
                        topics: {u.topics.map((t) => t.segment).join(", ")}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <label htmlFor="cuet-q-json" className="text-sm text-fg-muted">
            Items JSON (array)
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={copyTemplate}>
              {copied ? "Copied" : "Copy template"}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setText(TEMPLATE)} disabled={disabled}>
              Use template
            </Button>
          </div>
        </div>
        <textarea
          id="cuet-q-json"
          className={textareaClass}
          rows={14}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste a JSON array here, or use the template."
          spellCheck={false}
          disabled={disabled}
        />
        <details className="mt-2 text-xs text-fg-muted">
          <summary className="cursor-pointer">Template</summary>
          <pre className="mt-2 overflow-x-auto rounded-md border border-line bg-surface p-3">{TEMPLATE}</pre>
        </details>

        {errs.length > 0 && (
          <div className="mt-3">
            <ErrorBox>
              <p className="font-medium">Fix these first (client-side check):</p>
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
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" size="sm" onClick={validate} disabled={disabled || busy !== null} aria-busy={busy === "dry"}>
            {busy === "dry" ? "Validating…" : "Validate (dry run)"}
          </Button>
          <Button type="button" size="sm" onClick={doImport} disabled={disabled || busy !== null || !dryCurrent || validCount === 0} aria-busy={busy === "import"}>
            {busy === "import" ? "Importing…" : `Import ${validCount} draft${validCount === 1 ? "" : "s"}`}
          </Button>
          {dry && !dryCurrent && <span className="text-xs text-fg-subtle">The input changed since the dry run. Validate again.</span>}
          {disabled && <span className="text-xs text-fg-subtle">Needs the ADMIN role.</span>}
        </div>
      </Card>

      {dry && <ResultTable title="Dry run results" res={dry.res} note={`${validCount} valid. Duplicates and invalid items are left out of the import.`} />}
      {done && (
        <>
          <OkBox>
            Created {done.res.created} draft{done.res.created === 1 ? "" : "s"} for {done.segment}; {done.res.rejected} rejected.{" "}
            <Link className="underline" href={reviewDraftsHref(done.segment)}>
              Open the review queue for this subject
            </Link>
            .
          </OkBox>
          <ResultTable title="Import results" res={done.res} />
        </>
      )}
    </div>
  );
}

function ResultTable({ title, res, note }: { title: string; res: CuetQuestionImportResult; note?: string }) {
  return (
    <Card as="section" className="overflow-x-auto" aria-label={title}>
      <div className="p-4 pb-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {note && <p className="text-xs text-fg-muted">{note}</p>}
      </div>
      <table className="w-full min-w-[480px] text-left text-sm">
        <caption className="sr-only">{title}</caption>
        <thead className="border-y border-line text-xs text-fg-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Item</th>
            <th scope="col" className="px-3 py-2 font-medium">Status</th>
            <th scope="col" className="px-3 py-2 font-medium">Message</th>
          </tr>
        </thead>
        <tbody>
          {res.items.map((i) => (
            <tr key={i.index} className="border-b border-line/60 last:border-0">
              <td className="px-3 py-2 tabular-nums">#{i.index + 1}</td>
              <td className="px-3 py-2">
                <Badge tone={STATUS_TONE[i.status]}>{i.status}</Badge>
              </td>
              <td className="px-3 py-2 text-fg-muted">{i.message ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
