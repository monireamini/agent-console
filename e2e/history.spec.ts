import { expect, test, type Page } from "@playwright/test";
import {
  MOCK_REPLY_END,
  agentAnswer,
  conversationsNav,
  sendMessage,
  uniqueWords,
  userMessage,
} from "./helpers";

// Starts a chat from "/" and waits until the server has saved it. The sidebar title is the first
// prompt, and it appears only after the exchange is saved. Returns the URL of the chat.
async function createChat(page: Page, prompt: string): Promise<string> {
  await page.goto("/");
  await sendMessage(page, prompt);
  await expect(agentAnswer(page)).toContainText(MOCK_REPLY_END);
  await expect(
    conversationsNav(page).getByRole("link", { name: prompt, exact: true }),
  ).toBeVisible();
  return page.url();
}

test("a reload keeps the chat", async ({ page }) => {
  const prompt = uniqueWords("zorkreload", 2);
  const url = await createChat(page, prompt);

  await page.reload();

  await expect(page).toHaveURL(url);
  await expect(userMessage(page)).toHaveText(prompt);
  await expect(agentAnswer(page)).toContainText(MOCK_REPLY_END);
});

test("the server renders a saved chat", async ({ page }) => {
  const prompt = uniqueWords("zorkserver", 2);
  const url = await createChat(page, prompt);

  // A plain HTTP request runs no JavaScript: the messages are already in the HTML.
  // page.request sends the cookie of this browser.
  const html = await (await page.request.get(url)).text();

  expect(html).toContain(prompt);
  expect(html).toContain(MOCK_REPLY_END);
});

test("the chat page is rendered again on every request", async ({ page }) => {
  const url = await createChat(page, uniqueWords("zorkssr", 2));

  async function renderedAt() {
    const html = await (await page.request.get(url)).text();
    return /SSR, on every request.*?(\d{2}:\d{2}:\d{2} UTC)/s.exec(html)?.[1] ?? null;
  }

  const first = await renderedAt();
  expect(first).not.toBeNull();
  // The time has seconds, so the next request soon shows a new one. The poll waits for it.
  await expect.poll(renderedAt).not.toBe(first);
});

test("a saved chat opens from the sidebar", async ({ page }) => {
  const promptA = uniqueWords("zorkfirst", 2);
  const promptB = uniqueWords("zorksecond", 2);
  const urlA = await createChat(page, promptA);

  await conversationsNav(page).getByRole("button", { name: "New chat" }).click();
  await expect(page).toHaveURL("/");
  await sendMessage(page, promptB);
  await expect(page).toHaveURL(/\/chats\/[\w-]+$/);
  await expect(page).not.toHaveURL(urlA);
  await expect(agentAnswer(page)).toContainText(MOCK_REPLY_END);

  await conversationsNav(page).getByRole("link", { name: promptA, exact: true }).click();

  await expect(page).toHaveURL(urlA);
  await expect(userMessage(page)).toHaveText(promptA);
  await expect(agentAnswer(page)).toContainText(MOCK_REPLY_END);
});

test("a deleted chat is gone for good", async ({ page }) => {
  const prompt = uniqueWords("zorkdelete", 2);
  await createChat(page, prompt);
  const nav = conversationsNav(page);

  await nav.getByRole("button", { name: `Delete ${prompt}` }).click();

  // The row goes at once and the open chat is left.
  await expect(nav.getByRole("link", { name: prompt, exact: true })).toHaveCount(0);
  await expect(page).toHaveURL("/");
  // The server forgot it too.
  const list = await (await page.request.get("/api/conversations")).text();
  expect(list).not.toContain(prompt);
});

test("another browser cannot see a chat", async ({ page, browser }) => {
  const prompt = uniqueWords("zorkprivate", 2);
  const url = await createChat(page, prompt);
  // A new context has no cookies, like another person's browser.
  const stranger = await browser.newContext();
  const other = await stranger.newPage();

  const response = await other.goto(url);

  expect(response?.status()).toBe(404);
  await expect(conversationsNav(other).getByRole("link", { name: prompt })).toHaveCount(0);
  await stranger.close();
});
