import { Fragment, useState } from "react";
import type { Source } from "@/lib/agent/events";
import { Markdown } from "./markdown";

// A marker is "[2]" or a group such as "[1, 2]". "[2]" -> [1], "[1, 2]" -> [0, 1].
const MARKER = /\[\d+(?:\s*,\s*\d+)*\]/;

// Anything that does not point only at sources stays ordinary text, a whole group included.
function citedIndexes(part: string, count: number): number[] | null {
  if (!new RegExp(`^${MARKER.source}$`).test(part)) return null;
  const numbers = part.slice(1, -1).split(",").map(Number);
  return numbers.every((number) => number >= 1 && number <= count)
    ? numbers.map((number) => number - 1)
    : null;
}

// The answer text with its citation chips, and the list of sources under it. The open source
// lives here because both the chips and the list change it.
export function CitedAnswer({ text, sources }: { text: string; sources: Source[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  // Called for the plain text between markdown markers. The brackets in the pattern keep the
  // citation markers in the result of split.
  function renderCitations(chunk: string) {
    return chunk.split(new RegExp(`(${MARKER.source})`)).map((part, position) => {
      const indexes = citedIndexes(part, sources.length);
      if (indexes === null) return part;
      return (
        <Fragment key={position}>
          {indexes.map((index, place) => (
            <Fragment key={index}>
              {place > 0 && " "}
              <button
                type="button"
                aria-label={`Show source ${index + 1}`}
                onClick={() => setOpenIndex(index)}
                className="rounded bg-chip px-1.5 align-text-top text-xs text-ink hover:bg-line"
              >
                {index + 1}
              </button>
            </Fragment>
          ))}
        </Fragment>
      );
    });
  }

  return (
    <>
      <Markdown text={text} renderText={renderCitations} />
      {sources.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-muted">Sources</p>
          <ol aria-label="Sources">
            {sources.map((source, index) => {
              const open = openIndex === index;
              return (
                <li key={source.id}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenIndex(open ? null : index)}
                    className={`flex w-full gap-2 rounded-chip border px-2 py-1 text-left text-sm ${
                      open ? "border-line-focus bg-chip" : "border-transparent hover:bg-chip"
                    }`}
                  >
                    <span className="text-muted">{index + 1}</span>
                    <span className="min-w-0">
                      <span className="block">{source.title}</span>
                      {open && <span className="block text-muted">{source.snippet}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </>
  );
}
