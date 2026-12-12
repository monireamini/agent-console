/**
 * @jest-environment node
 */
import { listDocuments } from "./list-documents";

const chunk = (documentId: string, heading: string) => ({
  id: `${documentId}#${heading}`,
  documentId,
  title: documentId.toUpperCase(),
  heading,
  text: "",
});

describe("listDocuments", () => {
  it("groups chunks by document and lists a split section once", () => {
    const chunks = [chunk("a", "One"), chunk("a", "One"), chunk("a", "Two"), chunk("b", "One")];

    expect(listDocuments(chunks)).toEqual([
      { id: "a", title: "A", sections: ["One", "Two"] },
      { id: "b", title: "B", sections: ["One"] },
    ]);
  });
});
