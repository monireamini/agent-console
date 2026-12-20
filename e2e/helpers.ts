import { expect, type Page } from "@playwright/test";

// The mock agent always ends a plain answer with this sentence.
export const MOCK_REPLY_END = "token by token.";

export function messageBox(page: Page) {
  return page.getByRole("textbox", { name: "Message" });
}

export function agentAnswer(page: Page) {
  return page.getByRole("article", { name: "Agent", exact: true });
}

export function userMessage(page: Page) {
  return page.getByRole("article", { name: "You", exact: true });
}

export function conversationsNav(page: Page) {
  return page.getByRole("navigation", { name: "Conversations" });
}

// The page is rendered on the server and then hydrated. Text typed before hydration can be lost.
// The Send button is enabled only when React has the text, so we type again until it is.
export async function sendMessage(page: Page, text: string) {
  const box = messageBox(page);
  await expect(async () => {
    await box.fill(text);
    await expect(page.getByRole("button", { name: "Send" })).toBeEnabled({ timeout: 1000 });
  }).toPass();
  await box.press("Enter");
}

// Words that appear in no document, so the search finds nothing and the mock agent gives its
// slow plain reply (one token every 40 ms). Every test uses its own tag: the server keeps state.
export function uniqueWords(tag: string, count: number): string {
  return Array.from({ length: count }, (_, index) => `${tag}${index}`).join(" ");
}
