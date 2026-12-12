import type { Chunk } from "./chunker";

export type DocumentSummary = { id: string; title: string; sections: string[] };

// Groups chunks back into documents. A long section has several chunks but is listed once.
export function listDocuments(chunks: Chunk[]): DocumentSummary[] {
  const documents = new Map<string, DocumentSummary>();
  for (const { documentId, title, heading } of chunks) {
    const document = documents.get(documentId) ?? { id: documentId, title, sections: [] };
    if (!document.sections.includes(heading)) document.sections.push(heading);
    documents.set(documentId, document);
  }
  return [...documents.values()];
}
