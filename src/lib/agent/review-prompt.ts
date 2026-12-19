// What the reviewer agent is told. The reviewer is a second call to the same model, with a
// different job: it reads the question, the evidence and the answer, and judges the answer.
import type { ChatMessage } from "./ollama-client";

// A small model that is asked "is this answer supported?" tends to say yes. So the answer is cut
// into numbered sentences, and the reviewer must check each one against the evidence.
export const REVIEWER_SYSTEM_PROMPT = [
  "You check answers in a small chat app.",
  "You get a question, the evidence that was available, and an answer in numbered sentences (S1, S2, ...).",
  "Check every sentence: is what it says stated in the evidence?",
  'If every sentence is in the evidence, reply exactly: "All sentences are in the evidence."',
  'Otherwise reply "Not in the evidence:", then the numbers of those sentences and a few words on what is wrong.',
  "Be strict. A sentence that adds a detail the evidence does not state, or says something different, is not in the evidence.",
  'If there is no evidence, reply only: "No documents to check this answer against."',
  "Never rewrite the answer.",
].join("\n");

// "A. B!\nC" -> "S1: A.\nS2: B!\nS3: C". A line break also ends a sentence, as in a list.
function numberSentences(answer: string): string {
  return answer
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence !== "")
    .map((sentence, index) => `S${index + 1}: ${sentence}`)
    .join("\n");
}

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
        "Answer to check, by sentence:",
        numberSentences(answer),
      ].join("\n"),
    },
  ];
}
