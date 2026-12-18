import { parseBlocks } from "./parse-blocks";

const paragraph = (text: string) => ({ type: "paragraph", text });

describe("parseBlocks", () => {
  it("keeps a single line break inside a paragraph and splits on a blank line", () => {
    expect(parseBlocks("one\ntwo\n\nthree")).toEqual([paragraph("one\ntwo"), paragraph("three")]);
  });

  it("reads headings, and needs a space after the hashes", () => {
    expect(parseBlocks("# Title\n### Small")).toEqual([
      { type: "heading", level: 1, text: "Title" },
      { type: "heading", level: 3, text: "Small" },
    ]);
    expect(parseBlocks("#hashtag")).toEqual([paragraph("#hashtag")]);
  });

  it("reads a bullet list, also with a wide gap after the marker", () => {
    expect(parseBlocks("*   **Be kind**\n*   No spam")).toEqual([
      {
        type: "list",
        ordered: false,
        start: 1,
        items: [[paragraph("**Be kind**")], [paragraph("No spam")]],
      },
    ]);
  });

  it("keeps one list when a blank line separates two items", () => {
    const [list] = parseBlocks("- a\n\n- b");

    expect(list).toMatchObject({ type: "list", items: [[paragraph("a")], [paragraph("b")]] });
  });

  it("keeps the number an ordered list starts with", () => {
    expect(parseBlocks("3. c\n4. d")).toEqual([
      { type: "list", ordered: true, start: 3, items: [[paragraph("c")], [paragraph("d")]] },
    ]);
  });

  it("puts an indented list inside the item above it", () => {
    expect(parseBlocks("- a\n  - b\n- c")).toEqual([
      {
        type: "list",
        ordered: false,
        start: 1,
        items: [
          [paragraph("a"), { type: "list", ordered: false, start: 1, items: [[paragraph("b")]] }],
          [paragraph("c")],
        ],
      },
    ]);
  });

  it("ends a list at a line that is not indented", () => {
    expect(parseBlocks("- a\ntext")).toEqual([
      { type: "list", ordered: false, start: 1, items: [[paragraph("a")]] },
      paragraph("text"),
    ]);
  });

  it("reads a fenced code block", () => {
    expect(parseBlocks("```ts\nconst a = 1;\n```\nafter")).toEqual([
      { type: "code", text: "const a = 1;" },
      paragraph("after"),
    ]);
  });

  it("lets an unclosed fence run to the end, as in a half-streamed answer", () => {
    expect(parseBlocks("```\nlet a")).toEqual([{ type: "code", text: "let a" }]);
  });

  it("reads a rule and a quote", () => {
    expect(parseBlocks("---")).toEqual([{ type: "rule" }]);
    expect(parseBlocks("> a\n> b")).toEqual([{ type: "quote", blocks: [paragraph("a\nb")] }]);
  });
});
