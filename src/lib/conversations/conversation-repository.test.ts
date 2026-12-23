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
  it("creates an empty conversation", async () => {
    expect(await setup().create("me")).toMatchObject({ id: "c1", title: NEW_TITLE, exchanges: [] });
  });

  it("takes the title from the first prompt", async () => {
    const repository = setup();
    await repository.create("me");

    await repository.saveExchange("me", "c1", exchange("e1", "  What is\n2 + 2?  ", "4"));
    await repository.saveExchange("me", "c1", exchange("e2", "Thanks", "Welcome"));

    expect((await repository.get("me", "c1"))?.title).toBe("What is 2 + 2?");
  });

  it("replaces an exchange with the same id", async () => {
    const repository = setup();
    await repository.create("me");

    await repository.saveExchange("me", "c1", exchange("e1", "Hi", "first"));
    await repository.saveExchange("me", "c1", exchange("e1", "Hi", "second"));

    expect((await repository.get("me", "c1"))?.exchanges).toEqual([exchange("e1", "Hi", "second")]);
  });

  it("lists the most recently changed first", async () => {
    const repository = setup();
    await repository.create("me");
    await repository.create("me");

    await repository.saveExchange("me", "c1", exchange("e1", "Hi", "Hello"));

    const list = await repository.list("me");
    expect(list.map((item) => item.id)).toEqual(["c1", "c2"]);
  });

  it("keeps owners apart", async () => {
    const repository = setup();
    await repository.create("me");

    expect(await repository.list("you")).toEqual([]);
    expect(await repository.get("you", "c1")).toBeUndefined();
    expect(await repository.saveExchange("you", "c1", exchange("e1", "Hi", "Hello"))).toBe(false);
    expect(await repository.delete("you", "c1")).toBe(false);
    expect((await repository.get("me", "c1"))?.exchanges).toEqual([]);
  });

  it("removes a conversation 24 hours after its last change", async () => {
    let time = 0;
    const repository = createConversationRepository({ now: () => time, createId: () => "c1" });
    await repository.create("me");

    time = TTL_MS - 1;
    expect(await repository.list("me")).toHaveLength(1);
    time = TTL_MS;
    expect(await repository.list("me")).toEqual([]);
    expect(await repository.get("me", "c1")).toBeUndefined();
  });

  it("starts the 24 hours again on a new message", async () => {
    let time = 0;
    const repository = createConversationRepository({ now: () => time, createId: () => "c1" });
    await repository.create("me");

    time = TTL_MS - 1;
    await repository.saveExchange("me", "c1", exchange("e1", "Hi", "Hello"));
    time = TTL_MS + 1;

    expect(await repository.get("me", "c1")).toBeDefined();
  });

  it("returns copies", async () => {
    const repository = setup();
    const created = await repository.create("me");

    created.exchanges.push(exchange("e1", "Hi", "Hello"));

    expect((await repository.get("me", "c1"))?.exchanges).toEqual([]);
  });

  it("does not save into a deleted conversation", async () => {
    const repository = setup();
    await repository.create("me");

    expect(await repository.delete("me", "c1")).toBe(true);
    expect(await repository.saveExchange("me", "c1", exchange("e1", "Hi", "Hello"))).toBe(false);
    expect(await repository.get("me", "c1")).toBeUndefined();
  });
});
