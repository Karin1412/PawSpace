import test from "node:test";
import assert from "node:assert/strict";
import { createChatHandlers } from "../lib/chatHandlers.js";
import { pair } from "../lib/chatPolicy.js";

const A = "aaaaaaaaaaaaaaaaaaaaaaaa",
  B = "bbbbbbbbbbbbbbbbbbbbbbbb",
  C = "cccccccccccccccccccccccc";
function fakeDB() {
  let seq = 0;
  const ids = [A, B, C];
  const users = ids.map((id) => ({
    _id: id,
    id,
    role: "user",
    fullName: id[0],
    followers: ids.filter((x) => x !== id),
    following: ids.filter((x) => x !== id),
  }));
  const prefs = [],
    msgs = [],
    events = [];
  function equal(a, b) {
    return b === null ? a == null : String(a) === String(b);
  }
  function match(row, filter) {
    return Object.entries(filter).every(([k, v]) => {
      const actual = row[k];
      if (v && typeof v === "object" && !(v instanceof Date)) {
        if ("$ne" in v)
          return Array.isArray(actual)
            ? !actual.some((x) => equal(x, v.$ne))
            : !equal(actual, v.$ne);
        if ("$gt" in v) return actual > v.$gt;
      }
      return equal(actual, v);
    });
  }
  function query(rows) {
    let found = [...rows],
      single = false;
    return {
      sort(order) {
        const entries =
          typeof order === "string"
            ? [[order.replace(/^-/, ""), order.startsWith("-") ? -1 : 1]]
            : Object.entries(order);
        found.sort((a, b) => {
          for (const [k, d] of entries) {
            if (a[k] > b[k]) return d;
            if (a[k] < b[k]) return -d;
          }
          return 0;
        });
        return this;
      },
      limit(n) {
        found = found.slice(0, n);
        return this;
      },
      select() {
        return this;
      },
      populate() {
        return this;
      },
      one() {
        single = true;
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve(single ? found[0] || null : found).then(
          resolve,
          reject,
        );
      },
    };
  }
  function apply(row, update) {
    Object.assign(row, update.$set || {});
    for (const [k, v] of Object.entries(update.$addToSet || {}))
      if (!(row[k] || []).includes(v)) row[k] = [...(row[k] || []), v];
  }
  const User = {
    exists: async (f) => users.some((r) => match(r, f)),
    find: (f) => query(users.filter((r) => match(r, f))),
  };
  const Preference = {
    findOne: async (f) => prefs.find((r) => match(r, f)) || null,
    find: (f) => query(prefs.filter((r) => match(r, f))),
    async updateOne(f, u, o) {
      let row = prefs.find((r) => match(r, f));
      if (!row && o?.upsert) {
        row = { ...f };
        prefs.push(row);
      }
      if (row) apply(row, u);
    },
  };
  const Message = {
    async create(data) {
      const row = {
        _id: (++seq).toString(16).padStart(24, "0"),
        createdAt: new Date(),
        read: false,
        hiddenFor: [],
        ...data,
      };
      msgs.push(row);
      return { ...row, populate: async () => {} };
    },
    find: (f) => query(msgs.filter((r) => match(r, f))),
    findOne: (f) => query(msgs.filter((r) => match(r, f))).one(),
    exists: async (f) => msgs.some((r) => match(r, f)),
    countDocuments: async (f) => msgs.filter((r) => match(r, f)).length,
    async updateOne(f, u) {
      const row = msgs.find((r) => match(r, f));
      if (row) apply(row, u);
      return { matchedCount: row ? 1 : 0 };
    },
    async updateMany(f, u) {
      const rows = msgs.filter((r) => match(r, f));
      rows.forEach((r) => apply(r, u));
      return { modifiedCount: rows.length };
    },
    async deleteOne(f) {
      const i = msgs.findIndex((r) => match(r, f));
      if (i >= 0) msgs.splice(i, 1);
    },
  };
  const h = createChatHandlers({ Message, User, Preference });
  async function call(method, owner, other, body = {}, messageId) {
    const rooms = [];
    const io = {
      to(r) {
        rooms.push(r);
        return this;
      },
      emit(event) {
        events.push({ rooms: [...rooms], event });
      },
    };
    const req = {
      user: { id: owner },
      params: { receiverId: other, messageId },
      body,
      app: { get: () => io },
    };
    const res = {
      code: 200,
      status(n) {
        this.code = n;
        return this;
      },
      json(data) {
        this.data = data;
        return this;
      },
    };
    await h[method](req, res);
    return res;
  }
  const send = (a, b, content = "hello") =>
    call("createOrUpdateConversation", a, b, { receiverId: b, content });
  const change = (a, b, body) => call("updateSettings", a, b, body);
  const action = (a, b, id, action) =>
    call("messageAction", a, b, { action }, id);
  return { call, send, change, action, msgs, prefs, events };
}
test("block is bidirectional, durable, and can be removed", async () => {
  const d = fakeDB();
  assert.equal((await d.change(A, B, { blocked: true })).code, 200);
  assert.equal((await d.send(A, B)).code, 403);
  assert.equal((await d.send(B, A)).code, 403);
  assert.equal(d.msgs.length, 0);
  assert.equal(
    (await d.call("getConversation", B, A)).data.settings.canSend,
    false,
  );
  await d.change(A, B, { blocked: false });
  assert.equal((await d.send(B, A)).code, 200);
});
test("wrong peer or receiver, invalid messages rejected", async () => {
  const d = fakeDB();
  assert.equal((await d.send(A, A)).code, 400);
  assert.equal((await d.send(A, "bad")).code, 400);
  assert.equal((await d.send(A, B, " ")).code, 400);
  assert.equal((await d.change(A, B, { nickname: "x".repeat(61) })).code, 400);
  assert.equal(d.msgs.length, 0);
});
test("nickname and conversation pin only affect owner and pin sorts first", async () => {
  const d = fakeDB();
  await d.send(A, B);
  await d.send(A, C);
  await d.change(A, B, { nickname: "Cún", pinned: true });
  const a = await d.call("getConversation", A, B),
    b = await d.call("getConversation", B, A);
  assert.equal(a.data.settings.nickname, "Cún");
  assert.equal(a.data.settings.pinned, true);
  assert.equal(b.data.settings.nickname, "");
  assert.equal(b.data.settings.pinned, false);
  const list = await d.call("getRecentChats", A, B);
  assert.equal(list.data[0]._id, B);
  assert.deepEqual(d.events.at(-1).rooms, ["user:" + A]);
  await d.change(A, B, { pinned: false });
  assert.equal(
    (await d.call("getConversation", A, B)).data.settings.pinned,
    false,
  );
});
test("message pin shared; third party cannot pin, hide or recall; receiver cannot recall", async () => {
  const d = fakeDB();
  const id = (await d.send(A, B)).data._id;
  for (const op of ["pin", "hide", "recall"])
    assert.equal((await d.action(C, B, id, op)).code, 404);
  assert.equal((await d.action(B, A, id, "recall")).code, 404);
  assert.equal((await d.action(B, A, id, "pin")).code, 200);
  assert.equal((await d.call("getConversation", A, B)).data.pinned.length, 1);
  assert.equal((await d.call("getConversation", B, A)).data.pinned.length, 1);
  await d.action(A, B, id, "unpin");
  assert.equal((await d.call("getConversation", B, A)).data.pinned.length, 0);
  await d.action(A, B, id, "pin");
  assert.equal((await d.action(A, B, id, "recall")).code, 200);
  assert.equal(d.msgs[0].content, "");
  assert.equal(d.msgs[0].img, "");
  assert.ok(d.msgs[0].recalledAt);
  assert.equal((await d.call("getConversation", B, A)).data.pinned.length, 0);
  assert.equal((await d.action(B, A, id, "pin")).code, 404);
});
test("hide and clear only affect owner's visible history and unread", async () => {
  const d = fakeDB();
  const id = (await d.send(B, A)).data._id;
  await d.action(A, B, id, "hide");
  assert.equal((await d.call("getConversation", A, B)).data.messages.length, 0);
  assert.equal((await d.call("getConversation", B, A)).data.messages.length, 1);
  assert.equal(
    (await d.call("getRecentChats", A, B)).data.find((x) => x._id === B).unread,
    0,
  );
  await d.send(B, A, "second");
  await d.call("clearConversation", A, B);
  assert.equal((await d.call("getConversation", A, B)).data.messages.length, 0);
  assert.equal((await d.call("getConversation", B, A)).data.messages.length, 2);
  assert.ok(
    !(await d.call("getRecentChats", A, B)).data.some((x) => x._id === B),
  );
  await new Promise((r) => setTimeout(r, 5));
  await d.send(B, A, "new");
  assert.equal((await d.call("getConversation", A, B)).data.messages.length, 1);
  assert.equal(
    (await d.call("getRecentChats", A, B)).data.find((x) => x._id === B).unread,
    1,
  );
  await d.call("markRead", A, B);
  assert.equal(
    (await d.call("getRecentChats", A, B)).data.find((x) => x._id === B).unread,
    0,
  );
});
