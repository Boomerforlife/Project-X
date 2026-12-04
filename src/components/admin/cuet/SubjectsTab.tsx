"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CuetCreateSubjectBody, CuetPatchSubjectBody, type CuetAdminSubject, type CuetCategory } from "@projectx/contracts";
import { Button } from "@/components/ui/Button";
import { Card, Dialog } from "@/components/ui/Primitives";
import { adminCreateCuetSubject, adminPatchCuetSubject } from "@/lib/api/cuet";
import { CATEGORY, CATEGORY_ORDER, CONTENT_STATUS } from "@/components/cuet/meta";
import { Badge, ErrorBox, Field, OkBox, errText, fieldClass, n, zodIssues } from "./ui";

export const reviewDraftsHref = (segment: string) => `/admin/cuet/?tab=review&subject=${encodeURIComponent(segment)}`;

function CategorySelect({ value, onChange }: { value: CuetCategory; onChange: (v: CuetCategory) => void }) {
  return (
    <select className={fieldClass} value={value} onChange={(e) => onChange(e.target.value as CuetCategory)}>
      {CATEGORY_ORDER.map((c) => (
        <option key={c} value={c}>
          {CATEGORY[c].label}
        </option>
      ))}
    </select>
  );
}

export function SubjectsTab({ subjects, canWrite, onChanged }: { subjects: CuetAdminSubject[]; canWrite: boolean; onChanged: () => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<CuetCategory | "">("");
  const [edit, setEdit] = useState<CuetAdminSubject | null>(null);
  const [toggle, setToggle] = useState<CuetAdminSubject | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return subjects.filter((s) => (!cat || s.category === cat) && (!t || `${s.name} ${s.segment} ${s.official_code ?? ""}`.toLowerCase().includes(t)));
  }, [subjects, q, cat]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search name, segment or code" className="w-64">
          <input className={fieldClass} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. physics or 322" />
        </Field>
        <Field label="Category" className="w-48">
          <select className={fieldClass} value={cat} onChange={(e) => setCat(e.target.value as CuetCategory | "")}>
            <option value="">All categories</option>
            {CATEGORY_ORDER.map((c) => (
              <option key={c} value={c}>
                {CATEGORY[c].plural}
              </option>
            ))}
          </select>
        </Field>
        <p className="pb-2 text-sm text-fg-muted" role="status">
          {rows.length} of {subjects.length} subjects
        </p>
      </div>
      {notice && <OkBox>{notice}</OkBox>}

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <caption className="sr-only">CUET UG subjects</caption>
          <thead className="border-b border-line text-xs text-fg-muted">
            <tr>
              {["Subject", "Code", "Category", "Syllabus", "Units / topics", "Published", "Drafts", "Awaiting", "Disputed", "Mocks", "Selected by", "Content status", "Actions"].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.segment} className="border-b border-line/60 align-top last:border-0">
                <th scope="row" className="px-3 py-2 font-medium">
                  {s.name}
                  <div className="font-mono text-xs font-normal text-fg-subtle">{s.segment}</div>
                  {!s.is_active && <Badge tone="warn">Inactive</Badge>}
                </th>
                <td className="px-3 py-2 tabular-nums">{s.official_code ?? "-"}</td>
                <td className="px-3 py-2">{CATEGORY[s.category].label}</td>
                <td className="px-3 py-2">
                  {s.syllabus ? (
                    <>
                      {s.syllabus.label} {s.syllabus.provisional && <Badge tone="warn">Provisional</Badge>}
                      <div className="text-xs text-fg-subtle">{s.syllabus.verified ? "verified" : "not verified"} · {s.syllabus_versions} version{s.syllabus_versions === 1 ? "" : "s"}</div>
                    </>
                  ) : (
                    <span className="text-fg-subtle">None</span>
                  )}
                </td>
                <td className="px-3 py-2 tabular-nums">
                  {n(s.unit_count)} / {n(s.topic_count)}
                </td>
                <td className="px-3 py-2 tabular-nums">{n(s.published_questions)}</td>
                <td className="px-3 py-2 tabular-nums">{n(s.draft_questions)}</td>
                <td className="px-3 py-2 tabular-nums">{n(s.awaiting_verification)}</td>
                <td className="px-3 py-2 tabular-nums">{s.disputed ? <Badge tone="bad">{n(s.disputed)}</Badge> : 0}</td>
                <td className="px-3 py-2 tabular-nums">
                  {n(s.mock_tests)}
                  {s.draft_mocks > 0 && <span className="text-xs text-fg-subtle"> (+{s.draft_mocks} draft)</span>}
                </td>
                <td className="px-3 py-2 tabular-nums">{n(s.selected_by)}</td>
                <td className="px-3 py-2" style={{ color: CONTENT_STATUS[s.content_status].color }}>
                  {CONTENT_STATUS[s.content_status].label}
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Link href={reviewDraftsHref(s.segment)} className="inline-flex h-8 items-center rounded-md border border-line-strong px-2 text-xs hover:border-fg hover:bg-surface-2">
                      Review drafts
                    </Link>
                    <Button variant="secondary" size="sm" className="h-8 px-2 text-xs" disabled={!canWrite} onClick={() => setEdit(s)}>
                      Edit
                    </Button>
                    <Button variant="secondary" size="sm" className="h-8 px-2 text-xs" disabled={!canWrite} onClick={() => setToggle(s)}>
                      {s.is_active ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={13} className="px-3 py-8 text-center text-fg-muted">
                  No subjects match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <AddSubject disabled={!canWrite} onDone={(m) => { setNotice(m); onChanged(); }} />

      <EditDialog subject={edit} onClose={() => setEdit(null)} onDone={(m) => { setNotice(m); setEdit(null); onChanged(); }} />
      <ToggleDialog subject={toggle} onClose={() => setToggle(null)} onDone={(m) => { setNotice(m); setToggle(null); onChanged(); }} />
    </div>
  );
}

function EditDialog({ subject, onClose, onDone }: { subject: CuetAdminSubject | null; onClose: () => void; onDone: (msg: string) => void }) {
  return (
    <Dialog open={!!subject} onClose={onClose} title={subject ? `Edit ${subject.name}` : "Edit subject"}>
      {subject && <EditForm key={subject.segment} subject={subject} onClose={onClose} onDone={onDone} />}
    </Dialog>
  );
}

function EditForm({ subject, onClose, onDone }: { subject: CuetAdminSubject; onClose: () => void; onDone: (m: string) => void }) {
  const [name, setName] = useState(subject.name);
  const [code, setCode] = useState(subject.official_code ?? "");
  const [category, setCategory] = useState<CuetCategory>(subject.category);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = CuetPatchSubjectBody.safeParse({ name: name.trim(), official_code: code.trim() || null, category });
    if (!parsed.success) return setErr(zodIssues(parsed.error.issues).join("; "));
    setBusy(true);
    setErr(null);
    try {
      await adminPatchCuetSubject(subject.segment, parsed.data);
      onDone(`Saved ${name.trim()}.`);
    } catch (x) {
      setErr(errText(x, "Could not save"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-3" noValidate>
      <Field label="Name">
        <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Field label="NTA paper code (3 digits, optional)">
        <input className={fieldClass} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={3} />
      </Field>
      <Field label="Category">
        <CategorySelect value={category} onChange={setCategory} />
      </Field>
      <p className="text-xs text-fg-subtle">The URL segment ({subject.segment}) cannot be changed.</p>
      {err && <ErrorBox>{err}</ErrorBox>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={busy} aria-busy={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

function ToggleDialog({ subject, onClose, onDone }: { subject: CuetAdminSubject | null; onClose: () => void; onDone: (m: string) => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!subject) return;
    setBusy(true);
    setErr(null);
    try {
      await adminPatchCuetSubject(subject.segment, { is_active: !subject.is_active });
      onDone(`${subject.name} ${subject.is_active ? "deactivated" : "activated"}.`);
    } catch (x) {
      setErr(errText(x, "Could not change status"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={!!subject} onClose={onClose} title={subject?.is_active ? "Deactivate subject?" : "Activate subject?"}>
      {subject && (
        <div className="space-y-3 text-sm">
          <p className="text-fg-muted">
            {subject.is_active
              ? `${subject.name} will be hidden from students and the public CUET pages. Questions and attempts are kept.`
              : `${subject.name} will become visible to students again.`}
          </p>
          {err && <ErrorBox>{err}</ErrorBox>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" onClick={go} disabled={busy} aria-busy={busy}>
              {busy ? "Working…" : subject.is_active ? "Deactivate" : "Activate"}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function AddSubject({ disabled, onDone }: { disabled: boolean; onDone: (m: string) => void }) {
  const [segment, setSegment] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState<CuetCategory>("DOMAIN");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = CuetCreateSubjectBody.safeParse({ segment: segment.trim(), name: name.trim(), official_code: code.trim() || null, category });
    if (!parsed.success) return setErr(zodIssues(parsed.error.issues).join("; "));
    setBusy(true);
    setErr(null);
    try {
      const r = await adminCreateCuetSubject(parsed.data);
      onDone(`Created subject ${r.segment}. Import its syllabus next.`);
      setSegment("");
      setName("");
      setCode("");
    } catch (x) {
      setErr(errText(x, "Could not create subject"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card as="section" className="p-4 sm:p-5" aria-label="Add subject">
      <h2 className="text-sm font-semibold">Add subject</h2>
      <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" noValidate>
        <Field label="URL segment" hint="lowercase, hyphens, e.g. political-science">
          <input className={fieldClass} value={segment} onChange={(e) => setSegment(e.target.value)} disabled={disabled} required />
        </Field>
        <Field label="Name">
          <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} disabled={disabled} required />
        </Field>
        <Field label="NTA code" hint="3 digits, optional">
          <input className={fieldClass} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={3} disabled={disabled} />
        </Field>
        <Field label="Category">
          <CategorySelect value={category} onChange={setCategory} />
        </Field>
        <div className="sm:col-span-2 lg:col-span-4">
          {err && (
            <div className="mb-3">
              <ErrorBox>{err}</ErrorBox>
            </div>
          )}
          <Button type="submit" size="sm" disabled={disabled || busy} aria-busy={busy}>
            {busy ? "Creating…" : "Add subject"}
          </Button>
          {disabled && <span className="ml-3 text-xs text-fg-subtle">Needs the ADMIN role.</span>}
        </div>
      </form>
    </Card>
  );
}
