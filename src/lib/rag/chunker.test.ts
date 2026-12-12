/**
 * @jest-environment node
 */
import { chunkDocument } from "./chunker";

describe("chunkDocument", () => {
  it("makes one chunk per section, with the intro first", () => {
    const chunks = chunkDocument("doc", "# Title\n\nIntro.\n\n## On the server\n\nBody.\n");

    expect(chunks).toEqual([
      { id: "doc#intro", documentId: "doc", title: "Title", heading: "Intro", text: "Intro." },
      {
        id: "doc#on-the-server",
        documentId: "doc",
        title: "Title",
        heading: "On the server",
        text: "Body.",
      },
    ]);
  });

  it("skips an empty section", () => {
    const chunks = chunkDocument("doc", "# Title\n\n## Empty\n\n## Full\n\nBody.");

    expect(chunks.map((chunk) => chunk.id)).toEqual(["doc#full"]);
  });

  it("splits a long section between paragraphs and repeats one paragraph", () => {
    const chunks = chunkDocument("doc", "# T\n\n## S\n\naaaa\n\nbbbb\n\ncccc", 10);

    expect(chunks.map((chunk) => [chunk.id, chunk.text])).toEqual([
      ["doc#s", "aaaa\n\nbbbb"],
      ["doc#s-2", "bbbb\n\ncccc"],
    ]);
  });

  it("does not repeat a paragraph when both would be too long", () => {
    const chunks = chunkDocument("doc", "# T\n\n## S\n\naaaaaaaa\n\nbbbbbbbb", 10);

    expect(chunks.map((chunk) => chunk.text)).toEqual(["aaaaaaaa", "bbbbbbbb"]);
  });

  it("needs a title", () => {
    expect(() => chunkDocument("doc", "## S\n\nBody.")).toThrow('must start with a "# " title');
  });
});
