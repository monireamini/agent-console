// The prompt-based tool protocol (ADR 0014). The model has no native tool calling, so a tool
// call is one line of text, and everything here is plain string work: no model, no network.
export type ToolSpec = {
  name: string;
  description: string;
  // Every tool takes one text argument. Its name goes in the prompt and in the validation.
  argument: string;
};

export const TOOLS: ToolSpec[] = [
  {
    name: "calculator",
    description: "Calculates an arithmetic expression, for example 12*7.",
    argument: "expression",
  },
  {
    name: "search_docs",
    description: "Searches the documents of this project. Use it for questions about this app.",
    argument: "query",
  },
];

const MARKER = "TOOL:";

export const EXAMPLE_CALL = `${MARKER} {"name":"calculator","args":{"expression":"12*7"}}`;

function hasTool(tools: ToolSpec[], name: string): boolean {
  return tools.some((tool) => tool.name === name);
}

// The rules are firm on purpose: a small model otherwise answers a calculation from its head,
// or makes up an answer about this app instead of searching.
export function buildSystemPrompt(tools: ToolSpec[] = TOOLS): string {
  const list = tools
    .map((tool) => `- ${tool.name}: ${tool.description} Argument: "${tool.argument}".`)
    .join("\n");
  const rules = [
    hasTool(tools, "calculator") &&
      "- For any calculation, always use the calculator. Never work it out yourself.",
    hasTool(tools, "search_docs") &&
      "- For any question about this app, its features or its documents, always use search_docs first. Then answer only from the results, and never make up facts about this app.",
    "- For anything else, just answer.",
    `- A tool line starts with ${MARKER} and has nothing else. Never write "${MARKER}" inside a normal answer.`,
  ].filter((rule): rule is string => rule !== false);

  return [
    "You are a helpful assistant in a small chat app. Answer briefly, in plain text or markdown.",
    "",
    "You can use these tools:",
    list,
    "",
    "To use a tool, reply with exactly one line and nothing else:",
    EXAMPLE_CALL,
    "You will then get the result and can write the answer.",
    "",
    "Rules:",
    ...rules,
  ].join("\n");
}

export type ExampleMessage = { role: "user" | "assistant"; content: string };

// Earlier turns of the chat that show the model what a good conversation looks like. A small
// model follows examples better than rules. The search result has the same shape as the real
// one from `runTool`, and a test keeps them equal.
export function buildExampleMessages(tools: ToolSpec[] = TOOLS): ExampleMessage[] {
  const examples: ExampleMessage[] = [
    { role: "user", content: "Say hello in two words." },
    { role: "assistant", content: "Hello, friend." },
  ];
  if (hasTool(tools, "calculator")) {
    examples.push(
      { role: "user", content: "What is 8*9?" },
      { role: "assistant", content: `${MARKER} {"name":"calculator","args":{"expression":"8*9"}}` },
      { role: "user", content: "The calculator says: 8*9 = 72" },
      { role: "assistant", content: "8*9 is 72." },
    );
  }
  if (hasTool(tools, "search_docs")) {
    examples.push(
      { role: "user", content: "What happens to a failed request in this app?" },
      {
        role: "assistant",
        content: `${MARKER} {"name":"search_docs","args":{"query":"failed request retry"}}`,
      },
      {
        role: "user",
        content: [
          "Search results. Answer from them, and cite them like [1] with the numbers below:",
          "[1] Errors and retries › Retries: A failed request can be retried safely.",
        ].join("\n"),
      },
      { role: "assistant", content: "A failed request can be retried safely [1]." },
    );
  }
  return examples;
}

export type ReplyStart = "undecided" | "answer" | "tool";

// Decides from the first characters of a reply whether it is a tool call or an answer.
// "undecided" means: keep these characters back, they could still become "TOOL:".
// Once it says "answer", the text can be streamed to the user as it arrives.
// A small model also imitates a tool call in the wrong format, such as `SEARCH_DOCS: "..."`.
// That counts as a tool call too, so it goes to the repair and is not shown as an answer.
export function classifyStart(text: string, tools: ToolSpec[] = TOOLS): ReplyStart {
  const start = text.trimStart();
  if (start === "") return "undecided";

  if (start.startsWith("```")) {
    // A code fence may wrap the tool line, so look at what follows the fence line.
    const lineEnd = start.indexOf("\n");
    return lineEnd === -1 ? "undecided" : classifyStart(start.slice(lineEnd + 1), tools);
  }

  if (start.startsWith(MARKER)) return "tool";

  let undecided = MARKER.startsWith(start);
  const lower = start.toLowerCase();
  for (const { name } of tools) {
    if (lower.startsWith(name)) {
      const next = lower.charAt(name.length);
      if (next === ":" || next === "(") return "tool";
      // Just the name so far: a ":" may still come.
      if (next === "") undecided = true;
    } else if (name.startsWith(lower)) {
      undecided = true;
    }
  }
  return undecided ? "undecided" : "answer";
}

export type ToolRequest = { name: string; args: Record<string, string> };

export type ToolParse = { ok: true; call: ToolRequest } | { ok: false; problem: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The first complete {...} in the text. Braces inside strings do not count.
// A reply that was cut off has no end, so it gives null.
function extractJsonObject(text: string): string | null {
  const first = text.indexOf("{");
  if (first === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = first; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(first, i + 1);
    }
  }
  return null;
}

// Reads a whole tool reply. Code fences and text around the JSON are ignored, and extra
// arguments are dropped. Anything else that is wrong comes back as a `problem` written for the
// model, so it can be sent back as it is.
export function parseToolReply(text: string, tools: ToolSpec[] = TOOLS): ToolParse {
  const fail = (problem: string): ToolParse => ({ ok: false, problem });

  const json = extractJsonObject(text);
  if (json === null) return fail("There was no complete JSON object after TOOL:.");

  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return fail("The JSON was not valid.");
  }
  if (!isRecord(value)) return fail("The JSON must be an object.");

  const { name, args } = value;
  if (typeof name !== "string") return fail('The JSON needs a "name" with the tool name.');
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) return fail(`There is no tool called "${name}".`);

  const argument = isRecord(args) ? args[tool.argument] : undefined;
  if (typeof argument !== "string" || argument.trim() === "") {
    return fail(`The tool ${tool.name} needs "${tool.argument}" in "args", as non-empty text.`);
  }
  return { ok: true, call: { name: tool.name, args: { [tool.argument]: argument.trim() } } };
}

// What we say to the model after a reply we could not use. It gets one try.
export function buildRepairPrompt(problem: string, tools: ToolSpec[] = TOOLS): string {
  const names = tools.map((tool) => tool.name).join(", ");
  return [
    `Your last reply could not be used as a tool call. ${problem}`,
    `The tools are: ${names}. Reply again with exactly one line like this:`,
    EXAMPLE_CALL,
    "Or, if no tool is needed, just answer in plain text.",
  ].join("\n");
}
