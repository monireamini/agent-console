/**
 * @jest-environment node
 */
import { createConversationRepository, NEW_TITLE, type Exchange } from "./conversation-repository";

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
    expect(setup().create()).toMatchObject({ id: "c1", title: NEW_TITLE, exchanges: [] });
  });

  it("takes the title from the first prompt", () => {
    const repository = setup();
    repository.create();

    repository.saveExchange("c1", exchange("e1", "  What is\n2 + 2?  ", "4"));
    repository.saveExchange("c1", exchange("e2", "Thanks", "Welcome"));

    expect(repository.get("c1")?.title).toBe("What is 2 + 2?");
  });

  it("replaces an exchange with the same id", () => {
    const repository = setup();
    repository.create();

    repository.saveExchange("c1", exchange("e1", "Hi", "first"));
    repository.saveExchange("c1", exchange("e1", "Hi", "second"));

    expect(repository.get("c1")?.exchanges).toEqual([exchange("e1", "Hi", "second")]);
  });

  it("lists the most recently changed first", () => {
    const repository = setup();
    repository.create();
    repository.create();

    repository.saveExchange("c1", exchange("e1", "Hi", "Hello"));

    expect(repository.list().map((item) => item.id)).toEqual(["c1", "c2"]);
  });

  it("returns copies", () => {
    const repository = setup();
    const created = repository.create();

    created.exchanges.push(exchange("e1", "Hi", "Hello"));

    expect(repository.get("c1")?.exchanges).toEqual([]);
  });

  it("does not save into a deleted conversation", () => {
    const repository = setup();
    repository.create();

    expect(repository.delete("c1")).toBe(true);
    expect(repository.saveExchange("c1", exchange("e1", "Hi", "Hello"))).toBe(false);
    expect(repository.get("c1")).toBeUndefined();
  });
});
