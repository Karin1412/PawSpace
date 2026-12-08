import { visiblePosts } from "../lib/utils/privacy.js";
import express from "express";
import mongoose from "mongoose";
import { protectRoute } from "../middleware/protectRoute.js";
import User from "../models/user.model.js";
import Post from "../models/post.model.js";
import Pet from "../models/pet.js";
const router = express.Router();
const id = mongoose.Schema.Types.ObjectId;
const model = (name, fields) =>
  mongoose.model(name, new mongoose.Schema(fields, { timestamps: true }));
const Bookmark = model("Bookmark", {
  owner: { type: id, ref: "User" },
  post: { type: id, ref: "Post" },
});
Bookmark.schema.index({ owner: 1, post: 1 }, { unique: true });
const Group = model("Community", {
  name: String,
  description: String,
  owner: id,
  members: [id],
});
const Report = model("Report", {
  owner: id,
  post: { type: id, ref: "Post" },
  reason: String,
  status: { type: String, default: "pending" },
});
const Reminder = model("PetReminder", {
  owner: id,
  pet: { type: id, ref: "Pet" },
  title: String,
  due: Date,
  done: { type: Boolean, default: false },
});
const Turn = model("AITurn", {
  owner: id,
  question: String,
  answer: String,
  sources: [String],
});
const wrap = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    console.error(e.message);
    res
      .status(e.name === "CastError" ? 400 : 500)
      .json({ error: "Request failed" });
  }
};
const text = (v, n = 200) =>
  typeof v === "string" ? v.trim().slice(0, n) : "";
router.use(protectRoute);
router.get(
  "/search",
  wrap(async (req, res) => {
    const q = text(req.query.q);
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    res.json({
      users: await User.find({
        _id: { $ne: req.user._id },
        role: "user",
        locked: { $ne: true },
        $or: [{ username: regex }, { fullName: regex }],
      })
        .select("username fullName profileImg")
        .limit(30),
      posts: await Post.find({
        text: regex,
        ...(await visiblePosts(req.user)),
        communityId: null,
      })
        .populate("user", "username fullName profileImg")
        .populate("comments.user", "username fullName profileImg")
        .limit(30),
    });
  }),
);
router.get(
  "/bookmarks",
  wrap(async (req, res) =>
    res.json(
      (
        await Bookmark.find({ owner: req.user.id })
          .populate({
            path: "post",
            match: await visiblePosts(req.user),
            populate: [
              { path: "user", select: "username fullName profileImg" },
              { path: "comments.user", select: "username fullName profileImg" },
            ],
          })
          .sort("-createdAt")
      ).filter((b) => b.post),
    ),
  ),
);
router.post(
  "/bookmarks/:id",
  wrap(async (req, res) => {
    if (
      !(await Post.exists({
        _id: req.params.id,
        ...(await visiblePosts(req.user)),
      }))
    )
      return res.sendStatus(404);
    await Bookmark.updateOne(
      { owner: req.user.id, post: req.params.id },
      { $setOnInsert: { owner: req.user.id, post: req.params.id } },
      { upsert: true },
    );
    res.json({ ok: true });
  }),
);
router.delete(
  "/bookmarks/:id",
  wrap(async (req, res) => {
    await Bookmark.deleteOne({ owner: req.user.id, post: req.params.id });
    res.json({ ok: true });
  }),
);
router.get(
  "/groups",
  wrap(async (req, res) =>
    res.json(await Group.find().sort("-createdAt").limit(100)),
  ),
);
router.post(
  "/groups",
  wrap(async (req, res) => {
    const name = text(req.body.name, 80);
    if (!name) return res.status(400).json({ error: "Name required" });
    res.json(
      await Group.create({
        name,
        description: text(req.body.description, 500),
        owner: req.user.id,
        members: [req.user.id],
      }),
    );
  }),
);
router.post(
  "/groups/:id/join",
  wrap(async (req, res) =>
    res.json(
      await Group.findByIdAndUpdate(
        req.params.id,
        { $addToSet: { members: req.user.id } },
        { new: true },
      ),
    ),
  ),
);
router.get(
  "/groups/:id/posts",
  wrap(async (req, res) => {
    if (!(await Group.exists({ _id: req.params.id, members: req.user.id })))
      return res.status(403).json({ error: "Bạn chưa tham gia cộng đồng" });
    res.json(
      await Post.find({ communityId: req.params.id, hidden: { $ne: true } })
        .populate("user", "username fullName profileImg")
        .populate("comments.user", "username fullName profileImg")
        .sort("-createdAt"),
    );
  }),
);
router.post(
  "/groups/:id/leave",
  wrap(async (req, res) => {
    const g = await Group.findById(req.params.id);
    if (!g) return res.status(404).json({ error: "Không tìm thấy cộng đồng" });
    if (String(g.owner) === req.user.id)
      return res
        .status(400)
        .json({ error: "Chủ cộng đồng không thể rời nhóm" });
    await Group.updateOne({ _id: g.id }, { $pull: { members: req.user.id } });
    res.json({ ok: true });
  }),
);
router.post(
  "/reports/:id",
  wrap(async (req, res) => {
    const reason = text(req.body.reason, 500);
    if (
      !reason ||
      !(await Post.exists({
        _id: req.params.id,
        ...(await visiblePosts(req.user)),
      }))
    )
      return res.status(400).json({ error: "Invalid report" });
    const report = await Report.create({
      owner: req.user.id,
      post: req.params.id,
      reason,
    });
    req.app.get("io").to("admins").emit("report:update");
    res.json(report);
  }),
);
router.get(
  "/reminders",
  wrap(async (req, res) =>
    res.json(
      await Reminder.find({ owner: req.user.id })
        .populate("pet", "name")
        .sort("due"),
    ),
  ),
);
router.post(
  "/reminders",
  wrap(async (req, res) => {
    const title = text(req.body.title);
    const due = new Date(req.body.due);
    if (
      !title ||
      !Number.isFinite(+due) ||
      !(await Pet.exists({ _id: req.body.pet, owner: req.user.id }))
    )
      return res.status(400).json({ error: "Invalid reminder" });
    res.json(
      await Reminder.create({
        owner: req.user.id,
        pet: req.body.pet,
        title,
        due,
      }),
    );
  }),
);
router.patch(
  "/reminders/:id",
  wrap(async (req, res) =>
    res.json(
      await Reminder.findOneAndUpdate(
        { _id: req.params.id, owner: req.user.id },
        { $set: { done: true } },
        { new: true },
      ),
    ),
  ),
);
router.get(
  "/ai",
  wrap(async (req, res) =>
    res.json(
      await Turn.find({ owner: req.user.id }).sort("-createdAt").limit(30),
    ),
  ),
);
router.post(
  "/ai",
  wrap(async (req, res) => {
    const question = text(req.body.question, 1500);
    if (!question) return res.status(400).json({ error: "Question required" });
    let result;
    try {
      const r = await fetch(
        (process.env.AI_SERVICE_URL || "http://127.0.0.1:8000") + "/ask",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question }),
          signal: AbortSignal.timeout(60000),
        },
      );
      if (!r.ok) throw Error();
      result = await r.json();
    } catch {
      return res
        .status(503)
        .json({ error: "AI service unavailable. Start FastAPI." });
    }
    res.json(
      await Turn.create({
        owner: req.user.id,
        question,
        answer: result.answer,
        sources: result.sources,
      }),
    );
  }),
);
router.use("/admin", (req, res, next) =>
  req.user.role === "admin" ? next() : res.sendStatus(403),
);
router.get(
  "/admin",
  wrap(async (req, res) =>
    res.json({
      users: await User.countDocuments(),
      posts: await Post.countDocuments(),
      reports: await Report.find({ status: "pending" })
        .populate("post", "text")
        .limit(100),
    }),
  ),
);
router.patch(
  "/admin/reports/:id",
  wrap(async (req, res) =>
    res.json(
      await Report.findByIdAndUpdate(
        req.params.id,
        { $set: { status: "reviewed" } },
        { new: true },
      ),
    ),
  ),
);
export default router;
