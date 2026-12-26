import test from "node:test";
import assert from "node:assert/strict";
import {
  createProfilePinHandler,
  orderProfilePosts,
} from "../lib/profilePin.js";
const A = "a".repeat(24),
  B = "b".repeat(24),
  C = "c".repeat(24),
  D = "d".repeat(24),
  E = "e".repeat(24);
test("one pinned personal post, ownership and visibility checks, safe unpin", async () => {
  const docs = [
    { _id: A, user: "owner", communityId: null, hidden: false },
    { _id: B, user: "other", communityId: null, hidden: false },
    { _id: C, user: "owner", communityId: "group", hidden: false },
    { _id: D, user: "owner", communityId: null, hidden: true },
    { _id: E, user: "owner", communityId: null, hidden: false },
  ];
  let pinned = null;
  const handler = createProfilePinHandler({
    Post: {
      exists: async (f) =>
        docs.some(
          (d) =>
            d._id === f._id &&
            d.user === f.user &&
            d.communityId === f.communityId &&
            d.hidden !== f.hidden.$ne,
        ),
    },
    User: {
      updateOne: async (f, u) => {
        if (!Object.hasOwn(f, "pinnedPost") || f.pinnedPost === pinned)
          pinned = u.$set.pinnedPost;
      },
    },
  });
  const call = async (id, pin) => {
    const res = {
      code: 200,
      status(n) {
        this.code = n;
        return this;
      },
      json(x) {
        return this;
      },
    };
    await handler(
      {
        params: { id },
        body: { pinned: pin },
        user: { _id: "owner" },
        app: { get: () => undefined },
      },
      res,
    );
    return res.code;
  };
  for (const id of [B, C, D]) assert.equal(await call(id, true), 404);
  assert.equal(await call(A, true), 200);
  assert.equal(pinned, A);
  assert.equal(await call(E, true), 200);
  assert.equal(pinned, E);
  await call(A, false);
  assert.equal(pinned, E);
  await call(E, false);
  assert.equal(pinned, null);
  assert.equal(await call(A, "yes"), 400);
});
test("profile only sorts already-visible posts and ignores inaccessible pinned post", () => {
  const posts = [{ _id: A }, { _id: B }, { _id: C }];
  assert.deepEqual(
    orderProfilePosts(posts, B).map((p) => [p._id, p.profilePinned]),
    [
      [B, true],
      [A, false],
      [C, false],
    ],
  );
  assert.deepEqual(
    orderProfilePosts(posts, D).map((p) => p.profilePinned),
    [false, false, false],
  );
  assert.equal(posts[0].profilePinned, undefined);
});
