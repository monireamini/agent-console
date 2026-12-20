import { expect, test } from "@playwright/test";
import { agentAnswer, sendMessage } from "./helpers";

// Each prompt has a calculation, so the reply is always "The answer is N." and the tests can
// tell an answer that worked from one that stopped half way.

test("a busy agent is retried by itself", async ({ page }) => {
  await page.goto("/");

  await sendMessage(page, "/busy-once 6 + 7");

  // The error came before any output, so the page retries without asking (with a short wait).
  await expect(agentAnswer(page)).toContainText("The answer is 13.", { timeout: 20_000 });
  await expect(agentAnswer(page).getByText("Answered on attempt 2")).toBeVisible();
  await expect(agentAnswer(page).getByRole("alert")).toHaveCount(0);
});

test("a crash after some output shows an error, and Retry works", async ({ page }) => {
  await page.goto("/");

  await sendMessage(page, "/crash-once 2 + 3");

  // The user has already seen output, so there is no automatic retry.
  const answer = agentAnswer(page);
  await expect(answer.getByRole("alert")).toBeVisible();
  await expect(answer.getByText(/Request id:/)).toBeVisible();
  await expect(answer).not.toContainText("The answer is 5.");

  await page.getByRole("button", { name: "Retry" }).click();

  await expect(answer).toContainText("The answer is 5.");
  await expect(answer.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
});

test("an error the agent marks as final has no Retry button", async ({ page }) => {
  await page.goto("/");

  await sendMessage(page, "/fail 4 * 5");

  const answer = agentAnswer(page);
  await expect(answer.getByRole("alert")).toBeVisible();
  await expect(answer.getByText(/Request id:/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
});
