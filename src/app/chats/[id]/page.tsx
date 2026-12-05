import { Suspense } from "react";
import { RenderBadge } from "@/components/render-badge";
import { renderTime } from "@/lib/render-time";
import { SlowTrace, TraceFallback } from "./slow-trace";

// Render on the server for every visit, never at build time.
export const dynamic = "force-dynamic";

type ChatPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ChatPage({ params }: ChatPageProps) {
  const { id } = await params;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-xl font-medium">Chat {id}</h1>
      <div className="mt-6">
        <RenderBadge mode="ssr" renderedAt={renderTime()} />
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-[1fr_20rem]">
        <section aria-label="Chat" className="rounded-bubble bg-bubble p-4 text-sm text-muted">
          Chat messages will appear here.
        </section>
        <Suspense fallback={<TraceFallback />}>
          <SlowTrace chatId={id} />
        </Suspense>
      </div>
    </main>
  );
}
