/**
 * @jest-environment node
 */
import {
  createConversationRepository,
  NEW_TITLE,
  TTL_MS,
  type Exchange,
} from "./conversation-repository";

function setup() {
  let time = 0;
  let id = 0;
  return createConversationRepository({ now: () => ++time, createId: () => `c${++id}` });
}

const exchange = (id: string, prompt: string, text: string): Exchange => ({
  id,
  prompt,
  answer: { text, status: "done" },
});

describe("conversation repository", () => {
  it("creates an empty conversation", () => {
    expect(setup().create("me")).toMatchObject({ id: "c1", title: NEW_TITLE, exchanges: [] });
  });

  it("takes the title from the first prompt", () => {
    const repository = setup();
    repository.create("me");

    repository.saveExchange("me", "c1", exchange("e1", "  What is\n2 + 2?  ", "4"));
    repository.saveExchange("me", "c1", exchange("e2", "Thanks", "Welcome"));

    expect(repository.get("me", "c1")?.title).toBe("What is 2 + 2?");
  });

  it("replaces an exchange with the same id", () => {
    const repository = setup();
    repository.create("me");

    repository.saveExchange("me", "c1", exchange("e1", "Hi", "first"));
    repository.saveExchange("me", "c1", exchange("e1", "Hi", "second"));

    expect(repository.get("me", "c1")?.exchanges).toEqual([exchange("e1", "Hi", "second")]);
  });

  it("lists the most recently changed first", () => {
    const repository = setup();
    repository.create("me");
    repository.create("me");

    repository.saveExchange("me", "c1", exchange("e1", "Hi", "Hello"));

    expect(repository.list("me").map((item) => item.id)).toEqual(["c1", "c2"]);
  });

  it("keeps owners apart", () => {
    const repository = setup();
    repository.create("me");

    expect(repository.list("you")).toEqual([]);
    expect(repository.get("you", "c1")).toBeUndefined();
    expect(repository.saveExchange("you", "c1", exchange("e1", "Hi", "Hello"))).toBe(false);
    expect(repository.delete("you", "c1")).toBe(false);
    expect(repository.get("me", "c1")?.exchanges).toEqual([]);
  });

  it("removes a conversation 24 hours after its last change", () => {
    let time = 0;
    const repository = createConversationRepository({ now: () => time, createId: () => "c1" });
    repository.create("me");

    time = TTL_MS - 1;
    expect(repository.list("me")).toHaveLength(1);
    time = TTL_MS;
    expect(repository.list("me")).toEqual([]);
    expect(repository.get("me", "c1")).toBeUndefined();
  });

  it("starts the 24 hours again on a new message", () => {
    let time = 0;
    const repository = createConversationRepository({ now: () => time, createId: () => "c1" });
    repository.create("me");

    time = TTL_MS - 1;
    repository.saveExchange("me", "c1", exchange("e1", "Hi", "Hello"));
    time = TTL_MS + 1;

    expect(repository.get("me", "c1")).toBeDefined();
  });

  it("returns copies", () => {
    const repository = setup();
    const created = repository.create("me");

    created.exchanges.push(exchange("e1", "Hi", "Hello"));

    expect(repository.get("me", "c1")?.exchanges).toEqual([]);
  });

  it("does not save into a deleted conversation", () => {
    const repository = setup();
    repository.create("me");

    expect(repository.delete("me", "c1")).toBe(true);
    expect(repository.saveExchange("me", "c1", exchange("e1", "Hi", "Hello"))).toBe(false);
    expect(repository.get("me", "c1")).toBeUndefined();
  });
});
