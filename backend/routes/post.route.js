import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import {
  commentOnPost,
  createPost,
  deletePost,
  getAllPosts,
  getFollowingPosts,
  getLikedPosts,
  getUserPosts,
  likeUnlikePost,
  setProfilePin,
} from "../controllers/post.controller.js";

import Post from "../models/post.model.js";
import { visiblePosts } from "../lib/utils/privacy.js";
const router = express.Router();
router.get("/detail/:id", protectRoute, async (req, res) => {
  const p = await Post.findOne({
    _id: req.params.id,
    ...(await visiblePosts(req.user)),
  })
    .populate("user", "username fullName profileImg")
    .populate("comments.user", "username fullName profileImg");
  res.status(p ? 200 : 404).json(p || { error: "Bài viết không khả dụng" });
});

router.get("/all", protectRoute, getAllPosts);
router.get("/following", protectRoute, getFollowingPosts);
router.get("/likes/:id", protectRoute, getLikedPosts);
router.get("/user/:username", protectRoute, getUserPosts);
router.post("/create", protectRoute, createPost);
router.post("/like/:id", protectRoute, likeUnlikePost);
router.post("/comment/:id", protectRoute, commentOnPost);
router.patch("/pin/:id", protectRoute, setProfilePin);
router.delete("/:id", protectRoute, deletePost);

export default router;
