// This file is the page for the "/" route. It is a Server Component by default:
// it renders on the server and ships no JavaScript of its own to the browser.
// Nothing here reads the request, so Next.js renders it once at build time (static).
import { Composer } from "@/components/composer";
import { RenderBadge } from "@/components/render-badge";
import { renderTime } from "@/lib/render-time";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-xl font-medium">Agent Console</h1>
      <p className="mt-1 max-w-prose text-muted">
        Token streaming, cancellation, tool calls and traces for an LLM agent.
      </p>
      <div className="mt-6">
        <RenderBadge mode="static" renderedAt={renderTime()} />
      </div>
      <p className="mt-6 max-w-prose text-sm text-muted">
        The page is static, but the box below is a client island: it is rendered once on the server,
        then hydrated in the browser so that typing works.
      </p>
      <div className="mt-3 max-w-prose">
        <Composer />
      </div>
    </main>
  );
}
