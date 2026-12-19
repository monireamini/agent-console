// What the reviewer agent is told. The reviewer is a second call to the same model, with a
// different job: it reads the question, the evidence and the answer, and judges the answer.
import type { ChatMessage } from "./ollama-client";

export const REVIEWER_SYSTEM_PROMPT = [
  "You check answers in a small chat app.",
  "You get a question, the evidence that was available, and an answer.",
  "In one or two short sentences, say whether the answer is supported by the evidence.",
  "Name anything that is wrong or not supported.",
  "If there is no evidence, say that the answer could not be checked against the documents.",
  "Do not rewrite the answer.",
].join(" ");

export function buildReviewMessages(
  question: string,
  evidence: string[],
  answer: string,
): ChatMessage[] {
  const material = evidence.length > 0 ? evidence.join("\n\n") : "None. No tool was used.";
  return [
    { role: "system", content: REVIEWER_SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        `Question: ${question}`,
        "",
        "Evidence:",
        material,
        "",
        "Answer to check:",
        answer,
      ].join("\n"),
    },
  ];
}
