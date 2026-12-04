"use client";
import { useCallback, useEffect, useState } from "react";
import {
  PatchQuestionBody,
  type AdminQuestion,
  type AdminQuestionListItem,
  type ContentBlock,
  type CuetSubjectDetail,
  type PublicContentBlock,
  type SolutionVersionFull,
} from "@projectx/contracts";
import { Blocks } from "@/components/content/Blocks";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import {
  adminApprove,
  adminCreateSolution,
  adminGetQuestion,
  adminGetSolution,
  adminPatchQuestion,
  adminPublish,
  adminReject,
  adminTransition,
} from "@/lib/api/admin-review";
import { cuetSubject } from "@/lib/api/cuet";
import { isApiError } from "@/lib/api/errors";
import { Badge, ErrorBox, Field, OkBox, errText, fieldClass, fmtDate, parseJson, textareaClass, zodIssues } from "./ui";

const pretty = (s: string) => s.toLowerCase().replace(/_/g, " ");

/** Admin blocks reference assets by id only; show a figure placeholder instead of a broken image. */
function toPublic(blocks: ContentBlock[]): PublicContentBlock[] {
  return blocks.map((b) => (b.type === "image" ? { type: "paragraph" as const, text: `[Figure: ${b.alt || "no alt text"}]` } : b));
}

function blocksToText(blocks: ContentBlock[]): string {
  return blocks
    .map((b) => (b.type === "paragraph" ? b.text : b.type === "math" ? `$$${b.latex}$$` : b.type === "list" ? b.items.map((i) => `- ${i}`).join("\n") : ""))
    .filter(Boolean)
    .join("\n");
}

export function ReviewDetail({ id, isAdmin, onUpdated }: { id: string; isAdmin: boolean; onUpdated: (q: AdminQuestionListItem) => void }) {
  const [q, setQ] = useState<AdminQuestion | null>(null);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [sol, setSol] = useState<SolutionVersionFull | null>(null);
  const [solErr, setSolErr] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [subject, setSubject] = useState<CuetSubjectDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [unmet, setUnmet] = useState<string[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [mode, setMode] = useState<"none" | "edit" | "fix">("none");

  const pickVersion = (x: AdminQuestion, prefer?: string | null) => {
    const vs = [...x.solution_versions].sort((a, b) => b.version - a.version);
    return (prefer && vs.find((v) => v.id === prefer)?.id) || vs.find((v) => v.review_status === "PENDING")?.id || x.current_solution_id || vs[0]?.id || null;
  };

  const load = useCallback(
    async (prefer?: string | null) => {
      try {
        const x = await adminGetQuestion(id);
        setQ(x);
        setLoadErr(null);
        setVersionId(pickVersion(x, prefer));
        onUpdated(x);
        return x;
      } catch (e) {
        setLoadErr(errText(e, "Could not load the question"));
        return null;
      }
    },
    [id, onUpdated],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch for this question id
    void load();
  }, [load]);

  const seg = q?.subject?.segment;
  useEffect(() => {
    if (!seg) return;
    let live = true;
    cuetSubject(seg)
      .then((r) => live && setSubject(r.data))
      .catch(() => live && setSubject(null));
    return () => {
      live = false;
    };
  }, [seg]);

  useEffect(() => {
    if (!versionId) return;
    let live = true;
    adminGetSolution(id, versionId)
      .then((s) => {
        if (!live) return;
        setSol(s);
        setSolErr(null);
      })
      .catch((e) => {
        if (!live) return;
        setSol(null);
        setSolErr(errText(e, "Could not load the solution"));
      });
    return () => {
      live = false;
    };
  }, [id, versionId]);

  const shownSol = sol && sol.id === versionId ? sol : null;
  const labelOf = (optId: string) => q?.options.find((o) => o.id === optId)?.label ?? "?";
  const keyLabels = q?.answer_key && "correct_option_ids" in q.answer_key ? q.answer_key.correct_option_ids.map(labelOf) : null;
  const solLabels = shownSol?.final_answer && "correct_option_ids" in shownSol.final_answer ? shownSol.final_answer.correct_option_ids.map(labelOf) : null;
  const mismatch = !!keyLabels && !!solLabels && keyLabels.join() !== solLabels.join();

  /** Runs one action; on 409 reloads the question so the next try uses the fresh row_version. */
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr(null);
    setUnmet([]);
    try {
      await fn();
    } catch (e) {
      if (isApiError(e)) {
        if (e.code === "VERSION_CONFLICT") {
          setErr(`${errText(e)} The question was changed by someone else, so it has been reloaded. Check it and try again.`);
          await load(versionId);
        } else {
          setErr(errText(e));
          const d = e.details as { unmet?: unknown[] } | undefined;
          if (e.code === "PUBLISH_REQUIREMENTS_NOT_MET" && Array.isArray(d?.unmet)) setUnmet(d.unmet.map((u) => (typeof u === "string" ? u : JSON.stringify(u))));
        }
      } else setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const approve = (publish: boolean) =>
    run(async () => {
      if (!q || !versionId) return;
      setLog([]);
      const approved = await adminApprove(id, { solution_version_id: versionId, expected_row_version: q.row_version });
      setQ(approved);
      onUpdated(approved);
      setLog([`1. Approved. Verification is now ${pretty(approved.verification_status)}; the question key follows the approved solution.`]);
      if (publish) {
        const published = await adminPublish(id, { expected_row_version: approved.row_version });
        setQ(published);
        onUpdated(published);
        setLog((l) => [...l, `2. Published (${pretty(published.publication_status)}).`]);
      }
      await load(versionId);
    });

  const publishOnly = () =>
    run(async () => {
      if (!q) return;
      setLog([]);
      const p = await adminPublish(id, { expected_row_version: q.row_version });
      setLog(["Published."]);
      setQ(p);
      onUpdated(p);
      await load(versionId);
    });

  const unpublish = () =>
    run(async () => {
      if (!q) return;
      setLog([]);
      const p = await adminTransition(id, "unpublish", { expected_row_version: q.row_version, reason: reason.trim() });
      setLog(["Unpublished. Any published mock test containing this question was taken down automatically."]);
      setQ(p);
      onUpdated(p);
      setReason("");
      await load(versionId);
    });

  const reject = () =>
    run(async () => {
      if (!q) return;
      setLog([]);
      const p = await adminReject(id, { target: "QUESTION", reason: reason.trim() });
      setLog(["Question rejected."]);
      setQ(p);
      onUpdated(p);
      setReason("");
      await load(versionId);
    });

  if (loadErr)
    return (
      <ErrorBox>
        {loadErr}{" "}
        <Button size="sm" variant="secondary" className="ml-2" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorBox>
    );
  if (!q) return <Card className="p-8 text-center text-sm text-fg-muted">Loading question…</Card>;

  const published = q.publication_status === "PUBLISHED";
  const draft = q.publication_status === "DRAFT";
  const reasonOk = reason.trim().length >= 3;
  const canApprove = draft && shownSol?.review_status === "PENDING";
  const sortedVersions = [...q.solution_versions].sort((a, b) => b.version - a.version);

  return (
    <div className="space-y-4" aria-busy={busy}>
      <Card as="section" className="p-4 sm:p-5" aria-label="Question">
        <div className="flex flex-wrap items-center gap-2">
          {q.origin === "AI_GENERATED" ? <Badge tone="warn">AI-generated, needs checking</Badge> : <Badge>{pretty(q.origin)}</Badge>}
          <Badge tone={published ? "ok" : "muted"}>{pretty(q.publication_status)}</Badge>
          <Badge tone={q.verification_status === "HUMAN_VERIFIED" || q.verification_status === "OFFICIAL_KEY_MATCHED" ? "ok" : q.verification_status === "DISPUTED" ? "bad" : "warn"}>
            {pretty(q.verification_status)}
          </Badge>
          <span className="ml-auto font-mono text-xs text-fg-subtle">{q.slug} · v{q.row_version}</span>
        </div>
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div><dt className="inline text-fg-muted">Subject: </dt><dd className="inline">{q.subject?.name ?? "-"}</dd></div>
          <div><dt className="inline text-fg-muted">Unit: </dt><dd className="inline">{q.chapter?.name ?? "none"}{q.topic ? ` / ${q.topic.name}` : ""}</dd></div>
          <div><dt className="inline text-fg-muted">Difficulty: </dt><dd className="inline">{q.difficulty ? q.difficulty.toLowerCase() : "not set"}</dd></div>
          <div><dt className="inline text-fg-muted">Source: </dt><dd className="inline">{q.source ? `${q.source.name} (${q.source.code})` : "none"}{q.year ? `, ${q.year}` : ""}</dd></div>
          <div><dt className="inline text-fg-muted">Answer key: </dt><dd className="inline font-medium">{keyLabels ? keyLabels.join(", ") : q.answer_key ? "numerical" : "not set"}{q.answer_key_source ? ` (${pretty(q.answer_key_source)})` : ""}</dd></div>
          <div><dt className="inline text-fg-muted">Updated: </dt><dd className="inline">{fmtDate(q.updated_at)}</dd></div>
        </dl>
        <div className="mt-4 border-t border-line pt-4">
          <Blocks blocks={toPublic(q.structured_content)} fallback={q.question_text} zoom={false} />
          <ol className="mt-4 space-y-2">
            {q.options.map((o) => {
              const correct = q.answer_key && "correct_option_ids" in q.answer_key && q.answer_key.correct_option_ids.includes(o.id);
              return (
                <li key={o.id} className={`flex gap-3 rounded-md border px-3 py-2 ${correct ? "border-ok/60" : "border-line"}`}>
                  <span className="font-medium">{o.label}</span>
                  <div className="min-w-0 flex-1"><Blocks blocks={toPublic(o.content)} fallback="" zoom={false} /></div>
                  {correct && <Badge tone="ok">Key: correct</Badge>}
                </li>
              );
            })}
          </ol>
        </div>
      </Card>

      <Card as="section" className="p-4 sm:p-5" aria-label="Solution">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-sm font-semibold">Solution</h2>
          {sortedVersions.length > 0 && (
            <Field label="Version" className="w-72">
              <select className={fieldClass} value={versionId ?? ""} onChange={(e) => setVersionId(e.target.value)}>
                {sortedVersions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.version} · {pretty(v.provenance)} · {pretty(v.review_status)}
                    {v.id === q.current_solution_id ? " · current" : ""}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        {sortedVersions.length === 0 && <p className="mt-2 text-sm text-fg-muted">No solution version yet. Write one under &ldquo;Fix answer key / explanation&rdquo;.</p>}
        {solErr && <div className="mt-3"><ErrorBox>{solErr}</ErrorBox></div>}
        {versionId && !shownSol && !solErr && <p className="mt-3 text-sm text-fg-muted">Loading solution…</p>}
        {shownSol && (
          <div className="mt-3 space-y-3">
            <p className="text-sm">
              Final answer in this version: <strong>{solLabels ? solLabels.join(", ") : "numerical"}</strong>
              {mismatch && <span className="ml-2"><Badge tone="warn">Differs from the current key ({keyLabels?.join(", ")})</Badge></span>}
            </p>
            <ol className="space-y-3">
              {shownSol.steps.map((s) => (
                <li key={s.index} className="rounded-md border border-line p-3 text-sm">
                  <p className="mb-1 text-xs text-fg-muted">Step {s.index}{s.title ? `: ${s.title}` : ""}</p>
                  <Blocks blocks={toPublic(s.blocks)} fallback="" zoom={false} />
                </li>
              ))}
            </ol>
            {shownSol.edit_note && <p className="text-xs text-fg-subtle">Edit note: {shownSol.edit_note}</p>}
          </div>
        )}
        <p className="mt-3 text-xs text-fg-subtle">Approving a solution copies its final answer into the question&apos;s key and marks the question human verified. Check the key above matches the solution you approve.</p>
      </Card>

      <Card as="section" className="p-4 sm:p-5" aria-label="Actions">
        <h2 className="text-sm font-semibold">Actions</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void approve(false)} disabled={busy || !canApprove} aria-busy={busy}>
            Approve solution
          </Button>
          <Button size="sm" onClick={() => void approve(true)} disabled={busy || !canApprove || !isAdmin}>
            Approve &amp; publish
          </Button>
          {draft && (q.verification_status === "HUMAN_VERIFIED" || q.verification_status === "OFFICIAL_KEY_MATCHED") && (
            <Button size="sm" variant="secondary" onClick={() => void publishOnly()} disabled={busy || !isAdmin}>
              Publish
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setMode(mode === "fix" ? "none" : "fix")} aria-expanded={mode === "fix"}>
            Fix answer key / explanation
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setMode(mode === "edit" ? "none" : "edit")} aria-expanded={mode === "edit"}>
            Edit question
          </Button>
        </div>
        {!isAdmin && <p className="mt-2 text-xs text-fg-subtle">Publishing and unpublishing need the ADMIN role. Approving works for reviewers.</p>}
        {!canApprove && draft && <p className="mt-2 text-xs text-fg-subtle">Approve needs a pending solution version selected above.</p>}

        <div className="mt-4 border-t border-line pt-4">
          <Field label={published ? "Reason (unpublish or reject)" : "Reason (reject)"} hint="At least 3 characters. Unpublishing also takes down any published mock that contains this question.">
            <textarea className={textareaClass} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="mt-2 flex flex-wrap gap-2">
            {published && (
              <Button size="sm" variant="secondary" onClick={() => void unpublish()} disabled={busy || !isAdmin || !reasonOk}>
                Unpublish
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => void reject()} disabled={busy || !reasonOk}>
              Reject question
            </Button>
          </div>
        </div>

        <div className="mt-4 space-y-3" aria-live="polite">
          {log.length > 0 && <OkBox><ul>{log.map((l, i) => <li key={i}>{l}</li>)}</ul></OkBox>}
          {err && (
            <ErrorBox>
              <p>{err}</p>
              {unmet.length > 0 && (
                <>
                  <p className="mt-2 font-medium">Not ready to publish:</p>
                  <ul className="list-disc pl-5">{unmet.map((u, i) => <li key={i}>{u}</li>)}</ul>
                </>
              )}
            </ErrorBox>
          )}
        </div>
      </Card>

      {mode === "fix" && (
        <FixForm
          q={q}
          base={shownSol}
          busy={busy}
          onSave={(body) =>
            run(async () => {
              const created = await adminCreateSolution(id, body);
              setLog([`Created solution v${created.version}. It is selected above; approve it to update the question's key.`]);
              setMode("none");
              await load(created.id);
            })
          }
        />
      )}
      {mode === "edit" && (
        <EditForm
          q={q}
          units={subject?.units ?? []}
          busy={busy}
          onSave={(body) =>
            run(async () => {
              const p = await adminPatchQuestion(id, body);
              setLog(["Saved changes."]);
              setQ(p);
              onUpdated(p);
              setMode("none");
              await load(versionId);
            })
          }
        />
      )}
    </div>
  );
}

function FixForm({ q, base, busy, onSave }: { q: AdminQuestion; base: SolutionVersionFull | null; busy: boolean; onSave: (b: Parameters<typeof adminCreateSolution>[1]) => void }) {
  const initial = base?.final_answer && "correct_option_ids" in base.final_answer ? base.final_answer.correct_option_ids[0] : q.options[0]?.id;
  const [correct, setCorrect] = useState<string>(initial ?? "");
  const [steps, setSteps] = useState(base ? base.steps.map((s) => blocksToText(s.blocks)).join("\n\n") : "");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const supported = q.question_type === "SINGLE_MCQ";
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parts = steps.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    if (!correct) return setErr("Choose the correct option.");
    if (parts.length === 0) return setErr("Write at least one step.");
    if (note.trim().length < 1) return setErr("Add a short edit note (what you changed and why).");
    setErr(null);
    onSave({
      ...(base ? { based_on_version_id: base.id } : {}),
      final_answer: { type: "SINGLE_MCQ", correct_option_ids: [correct] },
      steps: parts.map((text, i) => ({ index: i + 1, title: null, blocks: [{ type: "paragraph" as const, text }] })),
      edit_note: note.trim(),
    });
  }
  return (
    <Card as="section" className="p-4 sm:p-5" aria-label="Fix answer key or explanation">
      <h2 className="text-sm font-semibold">Fix answer key / explanation</h2>
      <p className="mt-1 text-sm text-fg-muted">
        This creates a new solution version (human edited). It does not change the question until you approve that version; approving copies its final answer into the question&apos;s key.
        Steps: separate with a blank line; use $...$ for inline TeX and $$...$$ for display TeX. Figures and tables in the old version are not carried over.
      </p>
      {!supported ? (
        <p className="mt-3 text-sm text-bad">This form handles single-correct MCQs only.</p>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-3" noValidate>
          <fieldset>
            <legend className="text-sm text-fg-muted">Correct option</legend>
            <div className="mt-1 flex flex-wrap gap-4 text-sm">
              {q.options.map((o) => (
                <label key={o.id} className="flex items-center gap-2">
                  <input type="radio" name="fix-correct" checked={correct === o.id} onChange={() => setCorrect(o.id)} /> {o.label}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Explanation steps">
            <textarea className={textareaClass} rows={10} value={steps} onChange={(e) => setSteps(e.target.value)} />
          </Field>
          <Field label="Edit note (required)">
            <input className={fieldClass} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {err && <ErrorBox>{err}</ErrorBox>}
          <Button type="submit" size="sm" disabled={busy} aria-busy={busy}>
            Save as new solution version
          </Button>
        </form>
      )}
    </Card>
  );
}

function EditForm({ q, units, busy, onSave }: { q: AdminQuestion; units: CuetSubjectDetail["units"]; busy: boolean; onSave: (b: PatchQuestionBody) => void }) {
  const stem0 = JSON.stringify(q.structured_content, null, 2);
  const opts0 = JSON.stringify(q.options.map((o) => ({ label: o.label, content: o.content })), null, 2);
  const [stem, setStem] = useState(stem0);
  const [opts, setOpts] = useState(opts0);
  const [difficulty, setDifficulty] = useState<string>(q.difficulty ?? "");
  const [chapter, setChapter] = useState(q.chapter?.slug ?? "");
  const [errs, setErrs] = useState<string[]>([]);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const patch: Record<string, unknown> = { expected_row_version: q.row_version };
    if (stem !== stem0) {
      const j = parseJson(stem);
      if (!j.ok) return setErrs([`Stem: ${j.error}`]);
      patch.structured_content = j.value;
    }
    if (opts !== opts0) {
      const j = parseJson(opts);
      if (!j.ok) return setErrs([`Options: ${j.error}`]);
      patch.options = j.value;
    }
    if (difficulty && difficulty !== (q.difficulty ?? "")) patch.difficulty = difficulty;
    if (chapter && chapter !== (q.chapter?.slug ?? "")) patch.chapter = chapter;
    if (Object.keys(patch).length === 1) return setErrs(["Nothing changed."]);
    const parsed = PatchQuestionBody.safeParse(patch);
    if (!parsed.success) return setErrs(zodIssues(parsed.error.issues));
    setErrs([]);
    onSave(parsed.data);
  }
  return (
    <Card as="section" className="p-4 sm:p-5" aria-label="Edit question">
      <h2 className="text-sm font-semibold">Edit question</h2>
      <p className="mt-1 text-sm text-fg-muted">Only the fields you change are sent. Stem and options are the structured content blocks as JSON (paragraph, math, list...). Changing options may change option ids, so re-check the answer key afterwards.</p>
      <form onSubmit={submit} className="mt-3 space-y-3" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Difficulty">
            <select className={fieldClass} value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="">Not set</option>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </Field>
          <Field label="Unit">
            <select className={fieldClass} value={chapter} onChange={(e) => setChapter(e.target.value)}>
              {!q.chapter && <option value="">None</option>}
              {q.chapter && !units.some((u) => u.slug === q.chapter?.slug) && <option value={q.chapter.slug}>{q.chapter.name}</option>}
              {units.map((u) => (
                <option key={u.slug} value={u.slug}>
                  {u.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Stem (JSON content blocks)">
          <textarea className={textareaClass} rows={8} value={stem} onChange={(e) => setStem(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Options (JSON: label + content blocks)">
          <textarea className={textareaClass} rows={10} value={opts} onChange={(e) => setOpts(e.target.value)} spellCheck={false} />
        </Field>
        {errs.length > 0 && (
          <ErrorBox>
            <ul className="list-disc pl-5">{errs.map((m, i) => <li key={i}>{m}</li>)}</ul>
          </ErrorBox>
        )}
        <Button type="submit" size="sm" disabled={busy} aria-busy={busy}>
          Save changes
        </Button>
      </form>
    </Card>
  );
}
