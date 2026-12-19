// The search_docs tool: turns search results into a tool result and a cited answer.
import type { Retriever, SearchResult } from "../rag/retriever";
import type { Source } from "./events";

const SNIPPET_LENGTH = 160;

export type SearchOutcome = {
  ok: boolean;
  output: string;
  sources?: Source[];
  // The whole text of each source, in the same order, for a model to read. The user sees the
  // shorter snippet of the source.
  passages?: string[];
  // null means: nothing to cite, the agent answers as usual.
  reply: string | null;
};

// The documents are hard-wrapped, so line breaks are not meaningful.
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function toSource({ chunk, score }: SearchResult): Source {
  const text = oneLine(chunk.text);
  return {
    id: chunk.id,
    title: `${chunk.title} › ${chunk.heading}`,
    snippet: text.length > SNIPPET_LENGTH ? `${text.slice(0, SNIPPET_LENGTH).trimEnd()}…` : text,
    score: Math.round(score * 100) / 100,
  };
}

// The first sentence of each result. [1] is the first source, [2] the second.
function buildCitedReply(results: SearchResult[]): string {
  return results
    .map(({ chunk }, index) => {
      const [sentence = ""] = oneLine(chunk.text).split(/(?<=[.!?]) /);
      return `${sentence} [${index + 1}]`;
    })
    .join(" ");
}

export async function searchDocs(retriever: Retriever, query: string): Promise<SearchOutcome> {
  let results: SearchResult[];
  try {
    results = await retriever.search(query);
  } catch {
    return { ok: false, output: "The search failed.", reply: "I could not search the documents." };
  }

  if (results.length === 0) return { ok: true, output: "No matching documents", reply: null };

  return {
    ok: true,
    output: results.length === 1 ? "Found 1 source" : `Found ${results.length} sources`,
    sources: results.map(toSource),
    passages: results.map(({ chunk }) => oneLine(chunk.text)),
    reply: buildCitedReply(results),
  };
}
