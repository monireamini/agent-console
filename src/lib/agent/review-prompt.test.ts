import { buildReviewMessages, REVIEWER_SYSTEM_PROMPT } from "./review-prompt";

describe("buildReviewMessages", () => {
  it("gives the reviewer the question, the evidence and the answer", () => {
    const messages = buildReviewMessages("What is 12*7?", ["The calculator says: 84"], "It is 84.");

    expect(messages[0]).toEqual({ role: "system", content: REVIEWER_SYSTEM_PROMPT });
    const text = messages[1]?.content ?? "";
    expect(text).toContain("Question: What is 12*7?");
    expect(text).toContain("The calculator says: 84");
    expect(text).toContain("It is 84.");
  });

  it("says when no tool was used", () => {
    const text = buildReviewMessages("Hi", [], "Hello")[1]?.content ?? "";

    expect(text).toContain("None. No tool was used.");
  });
});
