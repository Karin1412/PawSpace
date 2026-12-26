import test from "node:test";
import assert from "node:assert/strict";
import { suggestedUsersPipeline } from "../lib/suggestedUsers.js";
test("suggested accounts exclude self and followed users; project viewer-specific pending only", () => {
  const p = suggestedUsersPipeline({ _id: "viewer", following: ["friend"] });
  assert.deepEqual(p[0].$match._id.$nin, ["viewer", "friend"]);
  assert.deepEqual(p[2].$project.requestPending, {
    $in: ["viewer", { $ifNull: ["$followRequests", []] }],
  });
  assert.deepEqual(Object.keys(p[2].$project).sort(), [
    "fullName",
    "profileImg",
    "requestPending",
    "username",
  ]);
});
