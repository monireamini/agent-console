import { expect, test } from "@playwright/test";
import {
  MOCK_REPLY_END,
  agentAnswer,
  messageBox,
  sendMessage,
  uniqueWords,
  userMessage,
} from "./helpers";

test("an answer streams and finishes", async ({ page }) => {
  const prompt = uniqueWords("zorkfinish", 2);
  await page.goto("/");

  await sendMessage(page, prompt);

  await expect(userMessage(page)).toHaveText(prompt);
  await expect(agentAnswer(page)).toContainText(MOCK_REPLY_END);
  await expect(page.getByRole("button", { name: "Stop" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
  await expect(messageBox(page)).toHaveValue("");
});

test("Stop cuts the answer", async ({ page }) => {
  // About 75 tokens at 40 ms each: roughly 3 seconds to click Stop.
  const prompt = uniqueWords("zorkstop", 60);
  await page.goto("/");

  await sendMessage(page, prompt);
  await expect(agentAnswer(page)).toContainText("You asked");
  await page.getByRole("button", { name: "Stop" }).click();

  await expect(agentAnswer(page).getByText("Stopped")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send" })).toBeVisible();
  await expect(agentAnswer(page)).not.toContainText(MOCK_REPLY_END);
});
