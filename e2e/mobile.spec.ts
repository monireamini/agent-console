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
