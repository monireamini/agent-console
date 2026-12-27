import { expect, test, type Page } from "@playwright/test";
import {
  hold,
  reply,
  replyThenError,
  startFakeOllama,
  status,
  type FakeOllama,
} from "./fake-ollama";
import { agentAnswer, sendMessage } from "./helpers";
import { FAKE_OLLAMA_PORT } from "./ports";

// These tests run against the second app server (AGENT_PROVIDER=ollama, reviewer on), whose
// "Ollama" is the fake below. The model replies are scripted by each test, so nothing depends on a
// real model. Every successful answer is followed by one more model call: the reviewer.

let fake: FakeOllama;

test.beforeAll(async () => {
  fake = await startFakeOllama(FAKE_OLLAMA_PORT);
});

test.afterAll(async () => {
  await fake.close();
});

test.beforeEach(() => {
  fake.reset();
});

// The app made exactly the model calls the test expected, no more and no fewer.
test.afterEach(() => {
  expect(fake.unscripted).toBe(0);
  expect(fake.remaining).toBe(0);
});

function trace(page: Page) {
  return page.getByRole("complementary", { name: "Trace" });
}

test("a tool call, an answer and a review", async ({ page }) => {
  const prompt = "How much is seventeen times twenty three?";
  fake.script(
    // A tool line arrives in pieces. The app holds it back until it is complete.
    reply("TOOL: ", '{"name":"calculator",', '"args":{"expression":"17*23"}}'),
    reply("17*23 ", "is 391."),
    reply("All sentences ", "are in the evidence."),
  );
  await page.goto("/");

  await sendMessage(page, prompt);

  const answer = agentAnswer(page);
  const card = answer.getByRole("group", { name: "Tool call: calculator" });
  await expect(card).toContainText("17*23");
  await expect(card).toContainText("391");
  await expect(answer).toContainText("17*23 is 391.");
  const steps = trace(page).getByRole("list", { name: "Agent steps" });
  await expect(steps).toContainText("Checking the answer");
  await expect(steps).toContainText("All sentences are in the evidence.");

  // What the app sent to the model.
  expect(fake.requests).toHaveLength(3);
  expect(fake.requests[0]?.model).toBe("fake-model");
  expect(fake.requests[0]?.options?.temperature).toBe(0);
  expect(fake.lastUser(0)).toBe(prompt);
  expect(fake.lastUser(1)).toContain("391");
  // The reviewer gets the answer split into numbered sentences.
  expect(fake.lastUser(2)).toContain("S1: 17*23 is 391.");
});

test("a search gives sources, and the reviewer can flag a sentence", async ({ page }) => {
  fake.script(
    reply('TOOL: {"name":"search_docs","args":{"query":"cancellation"}}'),
    reply("A user can stop an answer while it is streaming [1]."),
    reply("Not in the evidence: S1 says something the documents do not state."),
  );
  await page.goto("/");

  await sendMessage(page, "What happens when the user cancels an answer?");

  const answer = agentAnswer(page);
  // The search is real: it reads the documents of the project.
  await expect(answer.getByRole("group", { name: "Tool call: search_docs" })).toContainText(
    /Found \d+ sources?/,
  );
  await expect(answer.getByRole("button", { name: "Show source 1" })).toBeVisible();
  await expect(trace(page)).toContainText("Not in the evidence: S1");

  // The search went through embeddings, not the keyword fallback.
  expect(fake.embedded).toContain("search_query: cancellation");
  expect(fake.lastUser(1)).toContain("Search results");
  expect(fake.lastUser(2)).toContain("Evidence:");
  expect(fake.lastUser(2)).toContain("S1: A user can stop an answer while it is streaming [1].");
});

test("a broken tool line is repaired once", async ({ page }) => {
  fake.script(
    reply('TOOL: {"name":"nope","args":{}}'),
    reply('TOOL: {"name":"calculator","args":{"expression":"6*7"}}'),
    reply("6*7 is 42."),
    reply("All sentences are in the evidence."),
  );
  await page.goto("/");

  await sendMessage(page, "How much is six times seven?");

  const answer = agentAnswer(page);
  await expect(answer).toContainText("6*7 is 42.");
  await expect(answer.getByRole("group", { name: "Tool call: calculator" })).toContainText("42");
  await expect(trace(page).getByRole("list", { name: "Agent steps" })).toContainText(
    "Fixing the tool call",
  );
  // The repair prompt names the problem, so the model can fix it.
  expect(fake.lastUser(1)).toContain('There is no tool called "nope".');
});

test("a missing model is an error without Retry", async ({ page }) => {
  fake.script(status(404));
  await page.goto("/");

  await sendMessage(page, "Hello there");

  const answer = agentAnswer(page);
  await expect(answer.getByRole("alert")).toContainText("fake-model");
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
  // Not retryable, so the app asked the model only once.
  expect(fake.requests).toHaveLength(1);
});

test("a failure in the middle of an answer can be retried", async ({ page }) => {
  const prompt = "Tell me something";
  fake.script(
    replyThenError(["Partial answer "], "boom"),
    reply("It works now."),
    reply("All sentences are in the evidence."),
  );
  await page.goto("/");

  await sendMessage(page, prompt);

  // The user has already seen words, so the app does not retry by itself.
  const answer = agentAnswer(page);
  await expect(answer.getByRole("alert")).toBeVisible();
  await expect(answer).toContainText("Partial answer");

  await page.getByRole("button", { name: "Retry" }).click();

  await expect(answer).toContainText("It works now.");
  await expect(trace(page)).toContainText("All sentences are in the evidence.");
  await expect(answer.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
  expect(fake.lastUser(1)).toBe(prompt);
});

test("Stop closes the connection to the model", async ({ page }) => {
  fake.script(hold("Thinking about it "));
  await page.goto("/");

  await sendMessage(page, "Take your time");
  await expect(agentAnswer(page)).toContainText("Thinking about it");
  await page.getByRole("button", { name: "Stop" }).click();

  await expect(agentAnswer(page).getByText("Stopped")).toBeVisible();
  // The click went browser, then server, then the request to the model, which was closed.
  await expect.poll(() => fake.aborted).toBe(1);
  expect(fake.requests).toHaveLength(1);
});
