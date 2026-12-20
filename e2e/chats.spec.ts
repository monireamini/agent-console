import { expect, test } from "@playwright/test";
import {
  MOCK_REPLY_END,
  agentAnswer,
  conversationsNav,
  messageBox,
  sendMessage,
  uniqueWords,
  userMessage,
} from "./helpers";

test("the first message creates the chat", async ({ page }) => {
  const prompt = uniqueWords("zorkcreate", 2);
  await page.goto("/");

  await sendMessage(page, prompt);

  await expect(page).toHaveURL(/\/chats\/[\w-]+$/);
  await expect(agentAnswer(page)).toContainText(MOCK_REPLY_END);
  // The title of a chat is its first prompt.
  await expect(
    conversationsNav(page).getByRole("link", { name: prompt, exact: true }),
  ).toBeVisible();
});

test("New chat opens an empty chat", async ({ page }) => {
  const prompt = uniqueWords("zorknewchat", 2);
  await page.goto("/");
  await sendMessage(page, prompt);
  await expect(agentAnswer(page)).toContainText(MOCK_REPLY_END);

  await conversationsNav(page).getByRole("button", { name: "New chat" }).click();

  await expect(page).toHaveURL("/");
  await expect(messageBox(page)).toHaveValue("");
  await expect(userMessage(page)).toHaveCount(0);
});
