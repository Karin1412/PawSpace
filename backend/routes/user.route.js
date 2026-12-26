import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import {
  followUnfollowUser,
  getSuggestedUsers,
  getUserProfile,
  updateUser,
  getUsers,
  getAuthUser,
} from "../controllers/user.controller.js";

import User from "../models/user.model.js";
import Notification from "../models/notification.model.js";
const router = express.Router();
router.post("/requests/:id", protectRoute, async (req, res) => {
  const id = req.params.id;
  const u = await User.findOneAndUpdate(
    { _id: req.user.id, followRequests: id },
    { $pull: { followRequests: id } },
  );
  if (!u) return res.status(404).json({ error: "Không còn yêu cầu" });
  if (req.body.accept === true) {
    await User.updateOne(
      { _id: req.user.id },
      { $addToSet: { followers: id } },
    );
    await User.updateOne(
      { _id: id },
      { $addToSet: { following: req.user.id } },
    );
    await Notification.create({
      from: req.user.id,
      to: id,
      type: "followAccepted",
    });
    req.app
      .get("io")
      .to("user:" + id)
      .emit("notification:new");
  }
  req.app
    .get("io")
    ?.to("user:" + req.user.id)
    .to("user:" + id)
    .emit("follow:changed");
  res.json({ ok: true });
});

router.get("/profile/:username", protectRoute, getUserProfile);
router.get("/suggested", protectRoute, getSuggestedUsers);
router.post("/follow/:id", protectRoute, followUnfollowUser);
router.post("/update", protectRoute, updateUser);
router.get("/users", protectRoute, getUsers);
router.get("/auth", protectRoute, getAuthUser);

export default router;
