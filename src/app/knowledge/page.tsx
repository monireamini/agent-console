import { DocumentList } from "@/components/document-list";
import { RenderBadge } from "@/components/render-badge";
import { listDocuments } from "@/lib/rag/list-documents";
import { loadChunks } from "@/lib/rag/load-chunks";
import { renderTime } from "@/lib/render-time";

// ISR: the page is built once, then Next.js may re-render it in the background.
// The value must be a literal number so that Next.js can read it at build time.
export const revalidate = 60;

export default async function KnowledgePage() {
  const documents = listDocuments(await loadChunks());

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-xl font-medium">Knowledge</h1>
      <p className="mt-1 max-w-prose text-muted">
        The documents the agent can search. They change rarely, so regenerating this page once a
        minute is cheap and always fast for the visitor.
      </p>
      <DocumentList documents={documents} />
      <div className="mt-6">
        <RenderBadge mode="isr" renderedAt={renderTime()} />
      </div>
    </main>
  );
}
