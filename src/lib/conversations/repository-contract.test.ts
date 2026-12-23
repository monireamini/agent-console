/**
 * @jest-environment node
 */
// The same rules for every repository. Postgres runs only when TEST_DATABASE_URL is set.
import { Pool } from "pg";
import {
  createConversationRepository,
  type ConversationRepository,
  type Exchange,
} from "./conversation-repository";
import { createPostgresRepository } from "./postgres-repository";
import { TTL_MS } from "./rules";

const url = process.env.TEST_DATABASE_URL;
const pool = url ? new Pool({ connectionString: url }) : undefined;

type Factory = (now: () => number) => ConversationRepository;

const implementations: [string, Factory][] = [
  ["memory", (now) => createConversationRepository({ now })],
];
if (pool) implementations.push(["postgres", (now) => createPostgresRepository(pool, { now })]);

const exchange = (id: string, prompt: string, text = "ok"): Exchange => ({
  id,
  prompt,
  answer: { text, status: "done" },
});

afterAll(async () => {
  await pool?.end();
});

describe.each(implementations)("%s repository", (_name, make) => {
  // A new owner for each test, so rows left by earlier runs do not matter.
  async function setup() {
    let time = Date.now();
    const repository = make(() => time);
    const owner = crypto.randomUUID();
    const { id } = await repository.create(owner);
    const wait = (ms: number) => {
      time += ms;
    };
    return { repository, owner, id, wait };
  }

  it("saves exchanges in order and takes the title from the first", async () => {
    const { repository, owner, id } = await setup();

    await repository.saveExchange(owner, id, exchange("e1", "First"));
    await repository.saveExchange(owner, id, exchange("e2", "Second"));

    expect(await repository.get(owner, id)).toMatchObject({
      title: "First",
      exchanges: [exchange("e1", "First"), exchange("e2", "Second")],
    });
  });

  it("replaces an exchange with the same id, in its place", async () => {
    const { repository, owner, id } = await setup();
    await repository.saveExchange(owner, id, exchange("e1", "First", "old"));
    await repository.saveExchange(owner, id, exchange("e2", "Second"));

    await repository.saveExchange(owner, id, exchange("e1", "First", "new"));

    expect((await repository.get(owner, id))?.exchanges).toEqual([
      exchange("e1", "First", "new"),
      exchange("e2", "Second"),
    ]);
  });

  it("keeps owners apart", async () => {
    const { repository, owner, id } = await setup();
    const stranger = crypto.randomUUID();

    expect(await repository.list(stranger)).toEqual([]);
    expect(await repository.get(stranger, id)).toBeUndefined();
    expect(await repository.saveExchange(stranger, id, exchange("e1", "Hi"))).toBe(false);
    expect(await repository.delete(stranger, id)).toBe(false);
    expect((await repository.get(owner, id))?.exchanges).toEqual([]);
  });

  it("lists the most recently changed first", async () => {
    const { repository, owner, id, wait } = await setup();
    wait(1);
    const second = await repository.create(owner);
    wait(1);

    await repository.saveExchange(owner, id, exchange("e1", "Hi"));

    const list = await repository.list(owner);
    expect(list.map((item) => item.id)).toEqual([id, second.id]);
  });

  it("forgets a conversation 24 hours after its last change", async () => {
    const { repository, owner, id, wait } = await setup();
    wait(TTL_MS - 1);
    await repository.saveExchange(owner, id, exchange("e1", "Hi"));
    wait(TTL_MS - 1);
    expect(await repository.list(owner)).toHaveLength(1);

    wait(1);

    expect(await repository.list(owner)).toEqual([]);
    expect(await repository.get(owner, id)).toBeUndefined();
  });

  it("deletes once", async () => {
    const { repository, owner, id } = await setup();

    expect(await repository.delete(owner, id)).toBe(true);
    expect(await repository.delete(owner, id)).toBe(false);
  });
});
