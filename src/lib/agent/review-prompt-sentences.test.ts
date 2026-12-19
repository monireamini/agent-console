import { buildReviewMessages, REVIEWER_SYSTEM_PROMPT } from "./review-prompt";

const asked = (answer: string) => buildReviewMessages("q", [], answer)[1]?.content ?? "";

describe("the strict reviewer prompt", () => {
  it("numbers the sentences of the answer", () => {
    const text = asked("A one. B two! C three?");

    expect(text).toContain("S1: A one.");
    expect(text).toContain("S2: B two!");
    expect(text).toContain("S3: C three?");
  });

  it("keeps a citation inside its sentence", () => {
    expect(asked("Yes [1, 2]. No.")).toContain("S1: Yes [1, 2].\nS2: No.");
  });

  it("ends a sentence at a line break, as in a list", () => {
    expect(asked("- a\n- b")).toContain("S1: - a\nS2: - b");
  });

  it("tells the reviewer to check every sentence, strictly, with fixed replies", () => {
    expect(REVIEWER_SYSTEM_PROMPT).toContain("Check every sentence");
    expect(REVIEWER_SYSTEM_PROMPT).toContain("Be strict");
    expect(REVIEWER_SYSTEM_PROMPT).toContain("All sentences are in the evidence.");
    expect(REVIEWER_SYSTEM_PROMPT).toContain("Not in the evidence:");
    expect(REVIEWER_SYSTEM_PROMPT).toContain("No documents to check this answer against.");
  });
});
