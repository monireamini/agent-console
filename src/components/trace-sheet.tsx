"use client";

import { useEffect, useRef } from "react";
import type { TraceRun } from "@/lib/chat/trace-runs";
import { TraceTimeline } from "./trace-timeline";

// The trace of one answer as a bottom sheet, for screens with no trace column. A modal <dialog>
// gives the focus trap, Escape and the focus return for free.
export function TraceSheet({ run, onClose }: { run: TraceRun; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="trace-sheet-title"
      onClose={onClose}
      // The content fills the dialog, so a click on the dialog itself is a tap on the backdrop.
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close();
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[70dvh] w-full max-w-none rounded-t-bubble border-t border-line bg-sidebar p-0 text-sm text-muted backdrop:bg-black/60"
    >
      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="trace-sheet-title" className="font-medium text-ink">
            Trace
          </h2>
          <button
            type="button"
            aria-label="Close trace"
            onClick={() => dialog.current?.close()}
            className="rounded-chip px-3 py-1 hover:text-ink"
          >
            ✕
          </button>
        </div>
        {run.steps.length > 0 ? <TraceTimeline steps={run.steps} /> : <p>No agent steps.</p>}
        {run.requestId && (
          <p className="mt-2 font-mono text-xs break-all">Request id: {run.requestId}</p>
        )}
      </div>
    </dialog>
  );
}
