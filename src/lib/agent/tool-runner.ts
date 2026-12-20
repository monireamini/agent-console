// Runs one tool call from the model and says what the model should be told about it.
import type { Retriever } from "../rag/retriever";
import { calculate, findExpression } from "./calculator";
import type { Source } from "./events";
import { searchDocs } from "./search-docs";
import type { ToolRequest } from "./tool-protocol";

export type ToolRun = {
  ok: boolean;
  // What the trace shows.
  output: string;
  sources?: Source[];
  // What the model reads next, as the next message of the conversation.
  forModel: string;
};

export function toolLabel(name: string): string {
  switch (name) {
    case "calculator":
      return "Using the calculator";
    case "search_docs":
      return "Searching the documents";
    default:
      return `Using ${name}`;
  }
}

// A chunk is at most 800 characters, except one very long paragraph. This keeps the prompt small.
const PASSAGE_LIMIT = 1000;

function capPassage(passage: string): string {
  return passage.length > PASSAGE_LIMIT ? `${passage.slice(0, PASSAGE_LIMIT).trimEnd()}…` : passage;
}

// `sourceOffset` is the number of sources the answer already has. The chat numbers all sources
// of an answer in one list, so the numbers shown to the model must continue where it ended.
export async function runTool(
  call: ToolRequest,
  retriever: Retriever | undefined,
  sourceOffset: number,
): Promise<ToolRun> {
  switch (call.name) {
    case "calculator": {
      const expression = (call.args.expression ?? "").trim();
      // The calculator finds one operation inside a text. "(1+2)*3" would silently give 3.
      if (findExpression(expression) !== expression) {
        return {
          ok: false,
          output: "Only one operation, like 12*7.",
          forModel:
            "The calculator does one operation at a time, like 12*7. Calculate in steps, or answer without it.",
        };
      }
      const result = calculate(expression);
      return {
        ok: result.ok,
        output: result.output,
        forModel: result.ok
          ? `The calculator says: ${expression} = ${result.output}`
          : `The calculator failed: ${result.output}`,
      };
    }
    case "search_docs": {
      if (!retriever) {
        const output = "Search is not available.";
        return { ok: false, output, forModel: `${output} Answer without it.` };
      }
      const found = await searchDocs(retriever, call.args.query ?? "");
      if (!found.ok) {
        return {
          ok: false,
          output: found.output,
          forModel: "The search failed. Answer without it and say that the search failed.",
        };
      }
      if (!found.sources) {
        return {
          ok: true,
          output: found.output,
          forModel:
            "No document matched the search. Answer from your own knowledge and say that the documents had nothing on it.",
        };
      }
      // The model reads the whole passage. The snippet is only what fits in the Sources list.
      const lines = found.sources.map((source, index) => {
        const passage = capPassage(found.passages?.[index] ?? source.snippet);
        return `[${sourceOffset + index + 1}] ${source.title}: ${passage}`;
      });
      return {
        ok: true,
        output: found.output,
        sources: found.sources,
        forModel: [
          `Search results. Answer from them, and cite them like [${sourceOffset + 1}] with the numbers below:`,
          ...lines,
        ].join("\n"),
      };
    }
    default:
      return {
        ok: false,
        output: `Unknown tool: ${call.name}`,
        forModel: `There is no tool called ${call.name}. Answer without it.`,
      };
  }
}
