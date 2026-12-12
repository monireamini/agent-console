import type { DocumentSummary } from "@/lib/rag/list-documents";

// Presentational: each document with its section names.
export function DocumentList({ documents }: { documents: DocumentSummary[] }) {
  return (
    <ul aria-label="Documents" className="mt-6">
      {documents.map((document) => (
        <li key={document.id} className="border-t border-line py-3">
          <h2>{document.title}</h2>
          <ul aria-label={`Sections of ${document.title}`} className="mt-2 flex flex-wrap gap-2">
            {document.sections.map((section) => (
              <li key={section} className="rounded bg-chip px-2 text-xs">
                {section}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
