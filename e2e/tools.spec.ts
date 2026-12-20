import { expect, test, type Page } from "@playwright/test";
import { agentAnswer, sendMessage } from "./helpers";

function trace(page: Page) {
  return page.getByRole("complementary", { name: "Trace" });
}

test("the calculator shows a card, a trace and a review", async ({ page }) => {
  await page.goto("/");

  await sendMessage(page, "calculate 17 * 23");

  const card = agentAnswer(page).getByRole("group", { name: "Tool call: calculator" });
  await expect(card).toContainText("17 * 23");
  await expect(card).toContainText("Done");
  await expect(card).toContainText("391");
  await expect(agentAnswer(page)).toContainText("The answer is 391.");

  // The reviewer is a second agent: its step and its words are in the trace.
  const steps = trace(page).getByRole("list", { name: "Agent steps" });
  await expect(steps).toContainText("Using the calculator");
  await expect(steps).toContainText("Checking the answer");
  await expect(steps).toContainText("reviewer · Done");
  await expect(steps).toContainText("Checked the calculation: 17 * 23 = 391. The answer matches.");
});

test("a search shows sources and citation chips", async ({ page }) => {
  await page.goto("/");

  await sendMessage(page, "how does cancellation work");

  const answer = agentAnswer(page);
  await expect(answer.getByRole("group", { name: "Tool call: search_docs" })).toContainText(
    /Found \d+ sources?/,
  );

  // The chip and the source row open the same source.
  const firstSource = answer.getByRole("list", { name: "Sources" }).getByRole("button").first();
  await expect(firstSource).toHaveAttribute("aria-expanded", "false");
  await answer.getByRole("button", { name: "Show source 1" }).click();
  await expect(firstSource).toHaveAttribute("aria-expanded", "true");

  // The trace shows strength compared with the best result, not a raw score.
  await expect(trace(page)).toContainText("best match");
});
