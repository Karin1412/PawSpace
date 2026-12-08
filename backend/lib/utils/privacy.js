import User from "../../models/user.model.js";
import mongoose from "mongoose";
export async function visiblePosts(user) {
  const blocked = await User.find({
    isPrivate: true,
    _id: { $ne: user._id },
    followers: { $ne: user._id },
  }).distinct("_id");
  const groups = await mongoose
    .model("Community")
    .find({ members: user._id })
    .distinct("_id");
  return {
    hidden: { $ne: true },
    $or: [
      { communityId: null, user: { $nin: blocked } },
      { communityId: { $in: groups } },
    ],
  };
}
