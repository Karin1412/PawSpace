export function orderProfilePosts(posts, pinnedId) {
  const id = String(pinnedId || "");
  const result = posts.map((post) => ({
    ...(typeof post.toObject === "function" ? post.toObject() : post),
    profilePinned: String(post._id) === id,
  }));
  const pinned = result.find((p) => p.profilePinned);
  return pinned ? [pinned, ...result.filter((p) => !p.profilePinned)] : result;
}
export function createProfilePinHandler({ Post, User }) {
  return async (req, res) => {
    try {
      const id = req.params.id;
      if (!/^[a-f0-9]{24}$/i.test(id) || typeof req.body?.pinned !== "boolean")
        return res.status(400).json({ error: "Yêu cầu ghim không hợp lệ" });
      const owner = req.user._id;
      if (req.body.pinned) {
        if (
          !(await Post.exists({
            _id: id,
            user: owner,
            communityId: null,
            hidden: { $ne: true },
          }))
        )
          return res
            .status(404)
            .json({ error: "Chỉ được ghim bài viết cá nhân của bạn" });
        await User.updateOne({ _id: owner }, { $set: { pinnedPost: id } });
      } else {
        await User.updateOne(
          { _id: owner, pinnedPost: id },
          { $set: { pinnedPost: null } },
        );
      }
      req.app.get("io")?.emit("post:changed");
      return res.json({ ok: true });
    } catch (e) {
      return res
        .status(500)
        .json({ error: "Không thể cập nhật bài viết ghim" });
    }
  };
}
