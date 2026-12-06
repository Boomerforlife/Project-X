"use client";
import Link from "next/link";
import type { CuetAdminOverview } from "@projectx/contracts";
import { Card, Stat } from "@/components/ui/Primitives";
import { n } from "./ui";

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card as="section" className="p-4 sm:p-5" aria-label={title}>
      <h2 className="text-sm font-semibold">{title}</h2>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">{children}</div>
    </Card>
  );
}

export function OverviewTab({ data }: { data: CuetAdminOverview }) {
  const { users: u, content: c, activity: a, monitoring } = data;
  return (
    <div className="space-y-4">
      <Group title="Users">
        <Stat label="CUET students" value={n(u.total)} sub="selected a subject or practised" />
        <Stat label="Active, 7 days" value={n(u.active_7d)} />
        <Stat label="Active, 30 days" value={n(u.active_30d)} />
        <Stat label="With Plus now" value={n(u.plus)} />
        <Stat label="Paid after CUET" value={n(u.paid_after_cuet)} sub="order after first CUET activity" />
      </Group>
      <Group title="Content">
        <Stat label="Subjects" value={n(c.subjects)} />
        <Stat label="Practice ready" value={n(c.subjects_ready)} />
        <Stat label="Questions being added" value={n(c.subjects_in_progress)} />
        <Stat label="Syllabus only" value={n(c.subjects_not_started)} />
        <Stat label="Provisional syllabi" value={n(c.provisional_syllabi)} />
        <Stat label="Published questions" value={n(c.published_questions)} />
        <Stat label="Draft questions" value={n(c.draft_questions)} />
        <Stat label="Awaiting verification" value={n(c.awaiting_verification)} />
        <Stat label="Mocks published" value={n(c.published_mocks)} />
        <Stat label="Mocks draft" value={n(c.draft_mocks)} />
      </Group>
      <Group title="Activity">
        <Stat label="Attempts, all time" value={n(a.attempts_total)} />
        <Stat label="Attempts, 7 days" value={n(a.attempts_7d)} />
        <Stat label="Accuracy" value={a.accuracy === null ? "-" : `${Math.round(a.accuracy * 100)}%`} />
        <Stat label="Mock sessions" value={n(a.mock_sessions)} />
        <Stat label="Mocks completed" value={n(a.mock_sessions_completed)} />
      </Group>
      <Card as="section" className="p-4 text-sm" aria-label="Monitoring">
        <h2 className="font-semibold">Monitoring</h2>
        <p className="mt-1 text-fg-muted">{monitoring.note}</p>
        <p className="mt-2 text-fg-muted">
          <Link className="underline" href="/admin/?tab=system">
            Open the System &amp; API tab
          </Link>
        </p>
      </Card>
    </div>
  );
}
