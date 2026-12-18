import {
  buildRepairPrompt,
  buildSystemPrompt,
  classifyStart,
  EXAMPLE_CALL,
  parseToolReply,
  TOOLS,
} from "./tool-protocol";

describe("classifyStart", () => {
  it("waits while the text could still become TOOL:", () => {
    for (const text of ["", "  ", "T", "TOO", "TOOL"]) {
      expect(classifyStart(text)).toBe("undecided");
    }
  });

  it("knows a tool call, also after spaces", () => {
    expect(classifyStart("TOOL:")).toBe("tool");
    expect(classifyStart('  TOOL: {"name"')).toBe("tool");
  });

  it("knows an answer as soon as the text can no longer be TOOL:", () => {
    for (const text of ["Hello", "Th", "Tools are", "TOOth"]) {
      expect(classifyStart(text)).toBe("answer");
    }
  });

  it("looks past a code fence", () => {
    expect(classifyStart("```")).toBe("undecided");
    expect(classifyStart("```json\n")).toBe("undecided");
    expect(classifyStart("```json\nTOOL: {")).toBe("tool");
    expect(classifyStart("```ts\nconst a = 1;")).toBe("answer");
  });
});

describe("parseToolReply", () => {
  const call = { name: "calculator", args: { expression: "12*7" } };

  it("reads a tool call", () => {
    expect(parseToolReply(EXAMPLE_CALL)).toEqual({ ok: true, call });
  });

  it("ignores a code fence and text after the JSON", () => {
    const text = "```json\n" + EXAMPLE_CALL + "\n```\nI will calculate this for you.";

    expect(parseToolReply(text)).toEqual({ ok: true, call });
  });

  it("drops arguments the tool does not have", () => {
    const text = 'TOOL: {"name":"calculator","args":{"expression":" 1+1 ","unit":"cm"}}';

    expect(parseToolReply(text)).toEqual({
      ok: true,
      call: { name: "calculator", args: { expression: "1+1" } },
    });
  });

  it("is not confused by braces inside a string", () => {
    const text = 'TOOL: {"name":"search_docs","args":{"query":"what is {x}?"}}';

    expect(parseToolReply(text)).toEqual({
      ok: true,
      call: { name: "search_docs", args: { query: "what is {x}?" } },
    });
  });

  it("explains each problem", () => {
    const problem = (text: string) => {
      const result = parseToolReply(text);
      return result.ok ? "" : result.problem;
    };

    expect(problem("TOOL: nothing here")).toContain("no complete JSON");
    expect(problem('TOOL: {"name":"calculator","args":{"expression":')).toContain(
      "no complete JSON",
    );
    expect(problem("TOOL: {name: calculator}")).toContain("not valid");
    expect(problem('TOOL: {"args":{}}')).toContain('"name"');
    expect(problem('TOOL: {"name":"calc","args":{"expression":"1"}}')).toContain('"calc"');
    expect(problem('TOOL: {"name":"calculator","args":{}}')).toContain('"expression"');
    expect(problem('TOOL: {"name":"calculator","args":{"expression":5}}')).toContain("non-empty");
    expect(problem('TOOL: {"name":"search_docs"}')).toContain('"query"');
  });
});

describe("prompts", () => {
  it("lists every tool and its argument", () => {
    const prompt = buildSystemPrompt();

    for (const tool of TOOLS) {
      expect(prompt).toContain(tool.name);
      expect(prompt).toContain(`"${tool.argument}"`);
    }
  });

  it("shows an example that the parser accepts", () => {
    expect(parseToolReply(EXAMPLE_CALL).ok).toBe(true);
    expect(buildSystemPrompt()).toContain(EXAMPLE_CALL);
  });

  it("puts the problem and the tool names in the repair prompt", () => {
    const prompt = buildRepairPrompt("The JSON was not valid.");

    expect(prompt).toContain("The JSON was not valid.");
    expect(prompt).toContain("calculator, search_docs");
    expect(prompt).toContain(EXAMPLE_CALL);
  });
});
