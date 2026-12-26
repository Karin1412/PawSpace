import test from "node:test";
import assert from "node:assert/strict";
import { createAiHandlers } from "../lib/aiHandlers.js";
import { db, req, run } from "./aiMemory.mjs";

const upstream = async (url, options) => {
  if (url.endsWith("/health")) return Response.json({ ok: true });
  assert.deepEqual(Object.keys(JSON.parse(options.body)), ["question"]);
  return Response.json({
    answer: "Nội dung tham khảo [S1]",
    sources: ["Nguồn (https://example.org)"],
  });
};
const setup = (fetchImpl = upstream) => {
  const storage = db();
  return { ...storage, h: createAiHandlers({ ...storage, fetchImpl }) };
};
const create = async (h, owner) => (await run(h.create, req(owner))).data._id;
test("create, ask and auto-title persist server-controlled data", async () => {
  const { h, Turn } = setup();
  const id = await create(h, "a");
  const r = await run(
    h.ask,
    req("a", id, {
      question: "  Mèo ăn gì?  ",
      owner: "b",
      answer: "fake",
      conversation: "wrong",
    }),
  );
  assert.equal(r.code, 201);
  assert.equal(Turn.rows[0].owner, "a");
  assert.equal(r.data.conversation, id);
  assert.equal(r.data.question, "Mèo ăn gì?");
  assert.notEqual(r.data.answer, "fake");
  assert.equal((await run(h.list, req("a"))).data[0].title, "Mèo ăn gì?");
});
test("multiple threads and account isolation, including forged IDs", async () => {
  const { h } = setup();
  const a = await create(h, "a"),
    aa = await create(h, "a"),
    b = await create(h, "b");
  await run(h.ask, req("a", a, { question: "one" }));
  await run(h.ask, req("a", aa, { question: "two" }));
  await run(h.ask, req("b", b, { question: "secret" }));
  assert.equal((await run(h.list, req("a"))).data.length, 2);
  assert.equal(
    (await run(h.history, req("a", a))).data.turns[0].question,
    "one",
  );
  assert.equal(
    (await run(h.history, req("a", aa))).data.turns[0].question,
    "two",
  );
  for (const method of [h.history, h.ask, h.rename, h.remove])
    assert.equal(
      (await run(method, req("a", b, { question: "x", title: "x" }))).code,
      404,
    );
  assert.equal(
    (await run(h.history, req("b", b))).data.turns[0].question,
    "secret",
  );
});
test("rename persists, and is not overwritten by first question", async () => {
  const { h } = setup();
  const id = await create(h, "a");
  assert.equal(
    (await run(h.rename, req("a", id, { title: "  My pets  " }))).data.title,
    "My pets",
  );
  await run(h.ask, req("a", id, { question: "Hello" }));
  assert.equal((await run(h.list, req("a"))).data[0].title, "My pets");
  assert.equal((await run(h.rename, req("a", id, { title: " " }))).code, 400);
});
test("delete removes turns, preserves other threads, hides tombstone", async () => {
  const { h, Turn } = setup();
  const a = await create(h, "a"),
    b = await create(h, "a");
  await run(h.ask, req("a", a, { question: "one" }));
  await run(h.ask, req("a", b, { question: "two" }));
  assert.equal((await run(h.remove, req("a", a))).code, 200);
  assert.equal(Turn.rows.length, 1);
  assert.equal(Turn.rows[0].conversation, b);
  assert.equal((await run(h.history, req("a", a))).code, 404);
  assert.equal((await run(h.list, req("a"))).data.length, 1);
  assert.equal((await run(h.ask, req("a", a, { question: "x" }))).code, 404);
});
test("legacy history visible without migration, isolated, deletable and not recreated", async () => {
  const { h, Turn, Conversation } = setup();
  await Turn.create({ owner: "a", question: "old" });
  await Turn.create({ owner: "b", question: "other" });
  const id = (await run(h.list, req("a"))).data[0]._id;
  assert.equal((await run(h.list, req("a"))).data[0]._id, id);
  assert.equal(
    (await run(h.history, req("a", id))).data.turns[0].question,
    "old",
  );
  await run(h.rename, req("a", id, { title: "archived" }));
  await run(h.ask, req("a", id, { question: "new" }));
  assert.equal((await run(h.history, req("a", id))).data.turns.length, 2);
  await run(h.remove, req("a", id));
  assert.equal(Turn.rows.length, 1);
  assert.equal(Turn.rows[0].owner, "b");
  assert.equal((await run(h.list, req("a"))).data.length, 0);
  assert.equal(Conversation.rows.length, 1);
});
test("history pagination has no missing or duplicate rows", async () => {
  const { h, Turn } = setup();
  const id = await create(h, "a");
  for (let i = 0; i < 65; i++)
    await Turn.create({ owner: "a", conversation: id, question: String(i) });
  let cursor,
    seen = [];
  do {
    const page = (
      await run(h.history, req("a", id, null, cursor ? { before: cursor } : {}))
    ).data;
    seen.push(...page.turns.map((x) => x.question));
    cursor = page.nextCursor;
  } while (cursor);
  assert.deepEqual(
    seen,
    Array.from({ length: 65 }, (_, i) => String(64 - i)),
  );
  assert.equal(
    (await run(h.history, req("a", id, null, { before: "invalid" }))).code,
    400,
  );
});
test("invalid inputs or unavailable upstream never store a turn", async () => {
  const { h, Turn } = setup(async () => {
    throw Error("offline");
  });
  const id = await create(h, "a");
  for (const question of [" ", 1, "x".repeat(1501), null])
    assert.equal((await run(h.ask, req("a", id, { question }))).code, 400);
  assert.equal(
    (await run(h.ask, req("a", id, { question: "valid" }))).code,
    503,
  );
  assert.equal(Turn.rows.length, 0);
  assert.equal((await run(h.status, req("a"))).data.available, false);
});
test("health and malformed upstream", async () => {
  const { h } = setup();
  assert.equal((await run(h.status, req("a"))).data.available, true);
  for (const payload of [
    { answer: "", sources: [] },
    { answer: "ok", sources: [42] },
  ]) {
    const { h, Turn } = setup(async () => Response.json(payload));
    const id = await create(h, "a");
    assert.equal(
      (await run(h.ask, req("a", id, { question: "valid" }))).code,
      503,
    );
    assert.equal(Turn.rows.length, 0);
  }
});
test("deletion during AI generation cannot recreate a visible turn", async () => {
  let finish, started;
  const waiting = new Promise((resolve) => {
    started = resolve;
  });
  const { h, Turn } = setup(() => {
    started();
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  const id = await create(h, "a");
  const pending = run(h.ask, req("a", id, { question: "test" }));
  await waiting;
  await run(h.remove, req("a", id));
  finish(Response.json({ answer: "ok", sources: [] }));
  assert.equal((await pending).code, 404);
  assert.equal(Turn.rows.length, 0);
});
