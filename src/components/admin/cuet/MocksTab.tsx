"use client";
import { useCallback, useEffect, useState } from "react";
import { CuetCreateMockBody, type CuetAdminMock, type CuetAdminSubject } from "@projectx/contracts";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { adminCreateCuetMock, adminCuetMocks, adminSetCuetMockPublished } from "@/lib/api/cuet";
import { Badge, ErrorBox, Field, OkBox, errText, fieldClass, fmtDate, n, textareaClass, zodIssues } from "./ui";

export function MocksTab({ subjects, canWrite, onChanged }: { subjects: CuetAdminSubject[]; canWrite: boolean; onChanged: () => void }) {
  const [mocks, setMocks] = useState<CuetAdminMock[] | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [rowErr, setRowErr] = useState<{ slug: string; msg: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    adminCuetMocks()
      .then((m) => {
        if (!live) return;
        setMocks(m);
        setLoadErr(null);
      })
      .catch((e) => live && setLoadErr(errText(e, "Could not load mock tests")));
    return () => {
      live = false;
    };
  }, [tick]);
  const reload = useCallback(() => {
    setTick((t) => t + 1);
    onChanged();
  }, [onChanged]);

  async function setPublished(m: CuetAdminMock, publish: boolean) {
    setPending(m.slug);
    setRowErr(null);
    setNotice(null);
    try {
      await adminSetCuetMockPublished(m.slug, publish);
      setNotice(`${m.title} ${publish ? "published" : "unpublished"}.`);
      reload();
    } catch (x) {
      setRowErr({ slug: m.slug, msg: errText(x, publish ? "Could not publish" : "Could not unpublish") });
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-4">
      {loadErr && <ErrorBox>{loadErr}</ErrorBox>}
      {notice && <OkBox>{notice}</OkBox>}
      {rowErr && (
        <ErrorBox>
          <p>{rowErr.msg}</p>
          {/PUBLISH|NOT_PUBLISHED|published/i.test(rowErr.msg) && (
            <p className="mt-1 text-fg-muted">A mock can only go live when every one of its questions is published. Publish or replace the remaining questions in the review queue, then try again.</p>
          )}
        </ErrorBox>
      )}
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <caption className="sr-only">CUET UG mock tests</caption>
          <thead className="border-b border-line text-xs text-fg-muted">
            <tr>
              {["Mock", "Subject", "Questions", "Access", "Status", "Sessions", "Created", "Published", "Actions"].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!mocks && !loadErr && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-fg-muted">
                  Loading…
                </td>
              </tr>
            )}
            {mocks?.map((m) => {
              const live = m.publication_status === "PUBLISHED";
              return (
                <tr key={m.slug} className="border-b border-line/60 align-top last:border-0">
                  <th scope="row" className="px-3 py-2 font-medium">
                    {m.title}
                    <div className="font-mono text-xs font-normal text-fg-subtle">{m.slug}</div>
                  </th>
                  <td className="px-3 py-2">{m.subject.name}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {n(m.question_count)}
                    <div className="text-xs text-fg-subtle">{m.duration_min} min · {m.max_score} marks</div>
                  </td>
                  <td className="px-3 py-2">{m.access_tier === "PREMIUM" ? "Plus" : "Free"}</td>
                  <td className="px-3 py-2">
                    <Badge tone={live ? "ok" : "muted"}>{m.publication_status.toLowerCase()}</Badge>
                  </td>
                  <td className="px-3 py-2 tabular-nums">{n(m.sessions)}</td>
                  <td className="px-3 py-2 text-xs">{fmtDate(m.created_at)}</td>
                  <td className="px-3 py-2 text-xs">{fmtDate(m.published_at)}</td>
                  <td className="px-3 py-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      disabled={!canWrite || pending === m.slug}
                      aria-busy={pending === m.slug}
                      onClick={() => setPublished(m, !live)}
                    >
                      {pending === m.slug ? "Working…" : live ? "Unpublish" : "Publish"}
                    </Button>
                  </td>
                </tr>
              );
            })}
            {mocks && mocks.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-fg-muted">
                  No mock tests yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
      <CreateMock subjects={subjects} disabled={!canWrite} onCreated={(t) => { setNotice(`Created draft "${t}". Publish it when its questions are all published.`); reload(); }} />
    </div>
  );
}

function CreateMock({ subjects, disabled, onCreated }: { subjects: CuetAdminSubject[]; disabled: boolean; onCreated: (title: string) => void }) {
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tier, setTier] = useState<"FREE" | "PREMIUM">("FREE");
  const [auto, setAuto] = useState(true);
  const [ids, setIds] = useState("");
  const [errs, setErrs] = useState<string[]>([]);
  const [apiErr, setApiErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setApiErr(null);
    const question_ids = auto ? undefined : ids.split(/[\s,]+/).filter(Boolean);
    const parsed = CuetCreateMockBody.safeParse({
      subject,
      title: title.trim(),
      description: description.trim() || null,
      access_tier: tier,
      ...(question_ids ? { question_ids } : {}),
    });
    if (!parsed.success) return setErrs(zodIssues(parsed.error.issues));
    setErrs([]);
    setBusy(true);
    try {
      const m = await adminCreateCuetMock(parsed.data);
      onCreated(m.title);
      setTitle("");
      setDescription("");
      setIds("");
    } catch (x) {
      setApiErr(errText(x, "Could not create the mock"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" className="p-4 sm:p-5" aria-label="Create mock test">
      <h2 className="text-sm font-semibold">Create a mock test</h2>
      <p className="mt-1 text-sm text-fg-muted">
        Auto-pick takes the pattern&apos;s question count from published questions, spread across units; it fails with NOT_ENOUGH_QUESTIONS until enough are
        published. The mock is created as a draft.
      </p>
      <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2" noValidate>
        <Field label="Subject">
          <select className={fieldClass} value={subject} onChange={(e) => setSubject(e.target.value)} disabled={disabled}>
            <option value="">Choose…</option>
            {subjects.map((s) => (
              <option key={s.segment} value={s.segment}>
                {s.name} ({s.published_questions} published)
              </option>
            ))}
          </select>
        </Field>
        <Field label="Title">
          <input className={fieldClass} value={title} onChange={(e) => setTitle(e.target.value)} disabled={disabled} />
        </Field>
        <Field label="Description (optional)" className="sm:col-span-2">
          <textarea className={textareaClass} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} disabled={disabled} />
        </Field>
        <Field label="Access">
          <select className={fieldClass} value={tier} onChange={(e) => setTier(e.target.value as "FREE" | "PREMIUM")} disabled={disabled}>
            <option value="FREE">Free</option>
            <option value="PREMIUM">Plus (premium)</option>
          </select>
        </Field>
        <fieldset className="text-sm">
          <legend className="text-fg-muted">Questions</legend>
          <div className="mt-2 flex gap-4">
            <label className="flex items-center gap-2">
              <input type="radio" name="pick" checked={auto} onChange={() => setAuto(true)} disabled={disabled} /> Auto-pick
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="pick" checked={!auto} onChange={() => setAuto(false)} disabled={disabled} /> Paste question ids
            </label>
          </div>
        </fieldset>
        {!auto && (
          <Field label="Question ids, in order (UUIDs separated by commas, spaces or new lines)" className="sm:col-span-2">
            <textarea className={textareaClass} rows={5} value={ids} onChange={(e) => setIds(e.target.value)} spellCheck={false} disabled={disabled} />
          </Field>
        )}
        <div className="space-y-3 sm:col-span-2">
          {errs.length > 0 && (
            <ErrorBox>
              <ul className="list-disc pl-5">
                {errs.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </ErrorBox>
          )}
          {apiErr && (
            <ErrorBox>
              <p>{apiErr}</p>
              {/NOT_ENOUGH/i.test(apiErr) && <p className="mt-1 text-fg-muted">Not enough published questions in this subject. Review and publish more drafts first, or paste explicit question ids.</p>}
            </ErrorBox>
          )}
          <Button type="submit" size="sm" disabled={disabled || busy} aria-busy={busy}>
            {busy ? "Creating…" : "Create draft mock"}
          </Button>
          {disabled && <span className="ml-3 text-xs text-fg-subtle">Needs the ADMIN role.</span>}
        </div>
      </form>
    </Card>
  );
}
