import { renderTime } from "@/lib/render-time";

const DELAY_MS = 1500;

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

// An async Server Component. The page does not wait for it: <Suspense> in the page lets
// the rest of the HTML stream to the browser first, and this part arrives later.
// The delay stands in for slow work, such as loading the agent trace from a database.
export async function SlowTrace({ chatId }: { chatId: string }) {
  await sleep(DELAY_MS);

  return (
    <section aria-label="Trace" className="rounded-bubble bg-bubble p-4 text-sm">
      <h2 className="font-medium">Trace</h2>
      <p className="mt-1 text-muted">
        Loaded at <span className="font-mono">{renderTime()}</span> for chat{" "}
        <span className="font-mono">{chatId}</span>, {DELAY_MS / 1000} s after the page shell.
      </p>
    </section>
  );
}

// Shown in place of the trace until it is ready.
export function TraceFallback() {
  return (
    <div
      role="status"
      aria-label="Loading trace"
      className="h-24 animate-pulse rounded-bubble bg-bubble"
    />
  );
}
