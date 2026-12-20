import { expect, test } from "@playwright/test";

test("the health endpoint answers", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
});

test("the home page opens", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
});

test("the about page opens", async ({ page }) => {
  const response = await page.goto("/about");
  expect(response?.ok()).toBe(true);
});
