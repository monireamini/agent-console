import { expect, test } from "@playwright/test";
import { MOCK_REPLY_END, agentAnswer, conversationsNav, sendMessage, uniqueWords } from "./helpers";

test.use({ viewport: { width: 390, height: 844 } });

test("on a phone the conversations are in a drawer", async ({ page }) => {
  const prompt = uniqueWords("zorkphone", 2);
  await page.goto("/");
  await sendMessage(page, prompt);
  await expect(agentAnswer(page)).toContainText(MOCK_REPLY_END);
  await expect(conversationsNav(page)).toBeHidden();

  await page.getByRole("button", { name: "Open conversations" }).click();
  await expect(
    conversationsNav(page).getByRole("link", { name: prompt, exact: true }),
  ).toBeVisible();

  await conversationsNav(page).getByRole("button", { name: "New chat" }).click();

  await expect(page).toHaveURL("/");
  await expect(conversationsNav(page)).toBeHidden();
});

test("on a phone the trace of an answer opens as a sheet", async ({ page }) => {
  await page.goto("/");
  await sendMessage(page, "what is 31 * 3?");
  await expect(agentAnswer(page)).toContainText("93");

  await agentAnswer(page).getByRole("button", { name: "View trace" }).click();
  const sheet = page.getByRole("dialog", { name: "Trace" });
  await expect(sheet).toContainText("calculator");

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});
