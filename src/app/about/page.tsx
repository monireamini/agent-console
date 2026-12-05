import { RenderBadge } from "@/components/render-badge";
import { renderTime } from "@/lib/render-time";

// No request data and no revalidate setting: Next.js prerenders this page at build time.
export default function AboutPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-xl font-medium">About</h1>
      <p className="mt-1 max-w-prose text-muted">
        Agent Console is a learning project that shows the front-end side of AI products: streaming,
        cancellation, tool calls and traces.
      </p>
      <div className="mt-6">
        <RenderBadge mode="static" renderedAt={renderTime()} />
      </div>
    </main>
  );
}
