"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { ReportDialog } from "./ReportDialog";

/** "Report this question" for pages outside the practice player (public question pages). Works signed out too. */
export function ReportButton({ questionId, className }: { questionId: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          "inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg " +
          (className ?? "")
        }
      >
        <Icon name="alert" className="size-4" /> Report this question
      </button>
      <ReportDialog open={open} onClose={() => setOpen(false)} questionId={questionId} />
    </>
  );
}
