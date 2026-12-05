import { RenderBadge } from "@/components/render-badge";
import { renderTime } from "@/lib/render-time";

// ISR: the page is built once, then Next.js may re-render it in the background.
// The value must be a literal number so that Next.js can read it at build time.
export const revalidate = 60;

export default function KnowledgePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-xl font-medium">Knowledge</h1>
      <p className="mt-1 max-w-prose text-muted">
        Documents the agent can search will be listed here. A page like this changes rarely, so
        regenerating it once a minute is cheap and always fast for the visitor.
      </p>
      <div className="mt-6">
        <RenderBadge mode="isr" renderedAt={renderTime()} />
      </div>
    </main>
  );
}
