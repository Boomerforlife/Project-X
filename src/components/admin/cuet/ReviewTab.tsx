"use client";
/**
 * Review tab: list CUET questions (drafts by default), open one, and approve / publish / fix / reject / unpublish it
 * on the existing admin endpoints. Deep link: ?tab=review&subject=<segment>&pub=DRAFT&ver=<status>.
 * Keys: j / k = next / previous question (ignored while typing in a field).
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminQuestionListItem, CuetAdminSubject } from "@projectx/contracts";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { adminListQuestions } from "@/lib/api/admin-review";
import { cn } from "@/lib/cn";
import { ReviewDetail } from "./ReviewDetail";
import { Badge, ErrorBox, Field, errText, fieldClass } from "./ui";

const VERIFICATION = ["", "HUMAN_REVIEW_REQUIRED", "HUMAN_VERIFIED", "AUTOMATED_CHECKS_PASSED", "OFFICIAL_KEY_MATCHED", "DISPUTED", "PENDING"];
const pretty = (s: string) => s.toLowerCase().replace(/_/g, " ");

export function ReviewTab({ subjects, canWrite }: { subjects: CuetAdminSubject[]; canWrite: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const subject = params.get("subject") ?? "";
  const pub = params.get("pub") ?? "DRAFT";
  const ver = params.get("ver") ?? "";

  const setFilter = useCallback(
    (k: "subject" | "pub" | "ver", v: string) => {
      const p = new URLSearchParams(params.toString());
      if (v && !(k === "pub" && v === "DRAFT")) p.set(k, v);
      else p.delete(k);
      router.replace(`${pathname}?${p.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const [items, setItems] = useState<AdminQuestionListItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const filterKey = `${subject}|${pub}|${ver}|${reload}`;
  const loading = loaded !== filterKey;
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let live = true;
    adminListQuestions({
      exam: "cuet-ug",
      subject: subject ? `cuet-ug-${subject}` : undefined,
      publication_status: pub,
      verification_status: ver || undefined,
    })
      .then((r) => {
        if (!live) return;
        setItems(r.items);
        setCursor(r.nextCursor);
        setErr(null);
        setSelected((cur) => (cur && r.items.some((i) => i.id === cur) ? cur : (r.items[0]?.id ?? null)));
      })
      .catch((e) => live && setErr(errText(e, "Could not load questions")))
      .finally(() => live && setLoaded(filterKey));
    return () => {
      live = false;
    };
  }, [subject, pub, ver, filterKey]);

  async function loadMore() {
    if (!cursor) return;
    setMore(true);
    try {
      const r = await adminListQuestions({
        exam: "cuet-ug",
        subject: subject ? `cuet-ug-${subject}` : undefined,
        publication_status: pub,
        verification_status: ver || undefined,
        cursor,
      });
      setItems((cur) => [...cur, ...r.items]);
      setCursor(r.nextCursor);
    } catch (e) {
      setErr(errText(e, "Could not load more"));
    } finally {
      setMore(false);
    }
  }

  const move = useCallback(
    (d: 1 | -1) => {
      setSelected((cur) => {
        const i = items.findIndex((x) => x.id === cur);
        return items[Math.min(items.length - 1, Math.max(0, i + d))]?.id ?? cur;
      });
    },
    [items],
  );
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (e.key === "j") move(1);
      else if (e.key === "k") move(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  // Keep the selected row in view when moving with the keyboard.
  useEffect(() => {
    listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const onUpdated = useCallback((q: AdminQuestionListItem) => {
    setItems((cur) => cur.map((x) => (x.id === q.id ? { ...x, ...q } : x)));
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Subject" className="w-56">
          <select className={fieldClass} value={subject} onChange={(e) => setFilter("subject", e.target.value)}>
            <option value="">All CUET subjects</option>
            {subjects.map((s) => (
              <option key={s.segment} value={s.segment}>
                {s.name}
                {s.draft_questions ? ` (${s.draft_questions} drafts)` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Publication" className="w-40">
          <select className={fieldClass} value={pub} onChange={(e) => setFilter("pub", e.target.value)}>
            <option value="DRAFT">Drafts</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </Field>
        <Field label="Verification" className="w-56">
          <select className={fieldClass} value={ver} onChange={(e) => setFilter("ver", e.target.value)}>
            {VERIFICATION.map((v) => (
              <option key={v} value={v}>
                {v ? pretty(v) : "Any verification status"}
              </option>
            ))}
          </select>
        </Field>
        <Button variant="secondary" size="sm" onClick={() => setReload((r) => r + 1)} disabled={loading} aria-busy={loading}>
          Reload list
        </Button>
        <p className="pb-2 text-xs text-fg-subtle">Keys: j next, k previous.</p>
      </div>
      {err && <ErrorBox>{err}</ErrorBox>}

      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <Card as="section" className="overflow-hidden" aria-label="Questions">
          <p className="border-b border-line px-3 py-2 text-xs text-fg-muted" role="status">
            {loading ? "Loading…" : `${items.length} loaded${cursor ? ", more available" : ""}`}
          </p>
          <ul ref={listRef} className="max-h-[70vh] overflow-y-auto">
            {items.map((it, idx) => (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => setSelected(it.id)}
                  aria-current={selected === it.id ? "true" : undefined}
                  className={cn("block w-full border-b border-line/60 px-3 py-2 text-left text-sm hover:bg-surface-2", selected === it.id && "bg-surface-2")}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="tabular-nums text-fg-muted">#{idx + 1}</span>
                    <span className="flex gap-1">
                      {it.origin === "AI_GENERATED" && <Badge tone="warn">AI</Badge>}
                      <Badge tone={it.publication_status === "PUBLISHED" ? "ok" : "muted"}>{pretty(it.publication_status)}</Badge>
                    </span>
                  </span>
                  <span className="mt-1 block truncate font-mono text-xs">{it.slug}</span>
                  <span className="block text-xs text-fg-subtle">
                    {it.chapter?.name ?? "No unit"} · {it.difficulty ? it.difficulty.toLowerCase() : "no difficulty"} · {pretty(it.verification_status)}
                  </span>
                </button>
              </li>
            ))}
            {!loading && items.length === 0 && <li className="px-3 py-8 text-center text-sm text-fg-muted">No questions match.</li>}
          </ul>
          {cursor && (
            <div className="border-t border-line p-2">
              <Button variant="secondary" size="sm" className="w-full" onClick={loadMore} disabled={more} aria-busy={more}>
                {more ? "Loading…" : "Load more"}
              </Button>
            </div>
          )}
        </Card>

        <div className="min-w-0">
          {selected ? (
            <ReviewDetail key={selected} id={selected} isAdmin={canWrite} onUpdated={onUpdated} />
          ) : (
            <Card className="p-8 text-center text-sm text-fg-muted">{loading ? "Loading…" : "Select a question to review."}</Card>
          )}
        </div>
      </div>
    </div>
  );
}
