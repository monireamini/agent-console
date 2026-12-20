import { expect, test, type Browser } from "@playwright/test";
import { agentAnswer, sendMessage } from "./helpers";

// The mock agent repeats the prompt inside its answer, so the prompt decides what is rendered.
// The words are invented, so the search finds no document and the mock gives its plain reply.

test("markdown in an answer becomes elements", async ({ page }) => {
  await page.goto("/");

  await sendMessage(page, "**zorkbold** and *zorkital* and `zorkcode`");

  const answer = agentAnswer(page);
  await expect(answer.getByRole("strong")).toHaveText("zorkbold");
  await expect(answer.getByRole("emphasis")).toHaveText("zorkital");
  await expect(answer.getByRole("code")).toHaveText("zorkcode");
});

test("model output is never run as HTML", async ({ page }) => {
  await page.goto("/");

  await sendMessage(
    page,
    "[zorkevil](javascript:zorkscript) <img src=zorkimg> [zorkgood](https://zorkexample.zork)",
  );

  const answer = agentAnswer(page);
  // Only http, https and mailto become links. The rest stays text.
  await expect(answer.getByRole("link", { name: "zorkgood" })).toHaveAttribute(
    "href",
    "https://zorkexample.zork",
  );
  await expect(answer.getByRole("link", { name: "zorkevil" })).toHaveCount(0);
  await expect(answer).toContainText("[zorkevil](javascript:zorkscript)");
  // A tag in the text is shown as text. No image element is created.
  await expect(answer).toContainText("<img src=zorkimg>");
  await expect(answer.locator("img")).toHaveCount(0);
});

// Opens "/" in a new browser whose clock is fixed, and reads the two times of the badge.
async function readBadgeTimes(browser: Browser, baseURL: string | undefined, clock: string) {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.clock.setFixedTime(new Date(clock));
    await page.goto("/");
    const badge = page.getByRole("complementary", { name: "Rendering info" });
    await expect(badge).toContainText("Static (SSG)");
    // The chat box time shows "…" until the page is hydrated, so two times means it is ready.
    const times = badge.getByText(/\d{2}:\d{2}:\d{2} UTC/);
    await expect(times).toHaveCount(2);
    return { rendered: await times.first().innerText(), chatBox: await times.last().innerText() };
  } finally {
    await context.close();
  }
}

test("the static time is fixed and the chat box time is the browser's", async ({
  browser,
  baseURL,
}) => {
  const morning = await readBadgeTimes(browser, baseURL, "2030-01-01T10:00:00Z");
  const later = await readBadgeTimes(browser, baseURL, "2030-01-01T10:30:00Z");

  // The browser clock decides the chat box time.
  expect(morning.chatBox).toBe("10:00:00 UTC");
  expect(later.chatBox).toBe("10:30:00 UTC");
  // The page itself was built once, so every visit shows the same time.
  expect(later.rendered).toBe(morning.rendered);
});
