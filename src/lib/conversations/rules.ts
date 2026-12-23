// What every conversation repository agrees on.
export const NEW_TITLE = "New chat";
const MAX_TITLE = 60;
// A conversation is removed this long after its last change.
export const TTL_MS = 24 * 60 * 60 * 1000;

export function titleFrom(prompt: string): string {
  return prompt.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE) || NEW_TITLE;
}
