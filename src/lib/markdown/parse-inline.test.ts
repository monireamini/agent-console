import { parseInline, type Inline } from "./parse-inline";

const text = (value: string): Inline => ({ type: "text", text: value });

describe("parseInline", () => {
  it("finds bold text", () => {
    expect(parseInline("a **b** c")).toEqual([
      text("a "),
      { type: "strong", children: [text("b")] },
      text(" c"),
    ]);
  });

  it("finds code and italics", () => {
    expect(parseInline("`x` and *y*")).toEqual([
      { type: "code", text: "x" },
      text(" and "),
      { type: "em", children: [text("y")] },
    ]);
  });

  it("keeps an unclosed marker as text, as in a half-streamed answer", () => {
    expect(parseInline("**Hel")).toEqual([text("**Hel")]);
  });

  it("leaves underscores and spaced asterisks alone", () => {
    expect(parseInline("snake_case_name")).toEqual([text("snake_case_name")]);
    expect(parseInline("5 * 3 * 4")).toEqual([text("5 * 3 * 4")]);
  });

  it("makes a link from a web address", () => {
    expect(parseInline("[docs](https://example.com)")).toEqual([
      { type: "link", href: "https://example.com", children: [text("docs")] },
    ]);
  });

  it("does not make a link from a script address", () => {
    const nodes = parseInline("[x](javascript:alert(1))");

    expect(nodes.some((node) => node.type === "link")).toBe(false);
    expect(nodes.map((node) => (node.type === "text" ? node.text : "")).join("")).toBe(
      "[x](javascript:alert(1))",
    );
  });

  it("leaves a citation marker as text", () => {
    expect(parseInline("Yes [1]")).toEqual([text("Yes [1]")]);
  });
});
