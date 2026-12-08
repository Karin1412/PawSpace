import Notification from "../models/notification.model.js";
import express from "express";
import bcrypt from "bcryptjs";
import { jwtVerify } from "jose";
import Admin from "../models/admin.js";
import User from "../models/user.model.js";
import Post from "../models/post.model.js";
import mongoose from "mongoose";
import { generateTokenAndSetCookie } from "../lib/utils/generateToken.js";
export const adminRouter = express.Router();
export async function adminMe(req, res, next) {
  try {
    const { payload } = await jwtVerify(
      req.cookies.jwt,
      new TextEncoder().encode(process.env.JWT_SECRET),
      { algorithms: ["HS256"] },
    );
    if (payload.realm !== "admin") return next();
    const a = await Admin.findById(payload.userId).select("-password");
    return a ? res.json(a) : res.status(401).json({ error: "Unauthorized" });
  } catch {
    return next();
  }
}
adminRouter.post("/login", async (req, res) => {
  const { username, password } = req.body;
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    password.length > 72
  )
    return res.status(400).json({ error: "Thông tin không hợp lệ" });
  const a = await Admin.findOne({ username });
  if (!a || !(await bcrypt.compare(password, a.password)))
    return res.status(401).json({ error: "Sai thông tin đăng nhập" });
  await generateTokenAndSetCookie(a.id, res, "admin");
  res.json({ ok: true });
});
adminRouter.use(async (req, res, next) => {
  try {
    const { payload } = await jwtVerify(
      req.cookies.jwt,
      new TextEncoder().encode(process.env.JWT_SECRET),
      { algorithms: ["HS256"] },
    );
    if (
      payload.realm !== "admin" ||
      !(await Admin.exists({ _id: payload.userId }))
    )
      throw Error();
    next();
  } catch {
    return res.status(403).json({ error: "Forbidden" });
  }
});
adminRouter.get("/", async (req, res) =>
  res.json({
    users: await User.find({ role: "user" }).select(
      "username fullName email profileImg createdAt locked",
    ),
    posts: (
      await Post.find().populate("user", "username fullName profileImg")
    ).filter((p) => p.user),
    reports: await mongoose
      .model("Report")
      .find({ status: "pending" })
      .sort("-createdAt")
      .populate({
        path: "post",
        populate: { path: "user", select: "username fullName profileImg" },
      }),
  }),
);
adminRouter.patch("/users/:id", async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, role: "user" });
  if (!u) return res.sendStatus(404);
  u.locked = !u.locked;
  await u.save();
  if (u.locked) {
    const room = req.app.get("io").in("user:" + u.id);
    room.emit("account:locked");
    room.disconnectSockets(true);
  }
  res.json({ ok: true });
});
adminRouter.patch("/posts/:id", async (req, res) => {
  const p = await Post.findById(req.params.id);
  if (!p) return res.sendStatus(404);
  p.hidden = !p.hidden;
  await p.save();
  req.app.get("io")?.emit("post:changed");
  res.json({ ok: true });
});
adminRouter.delete("/posts/:id", async (req, res) => {
  await Post.deleteOne({ _id: req.params.id });
  await mongoose.model("Bookmark").deleteMany({ post: req.params.id });
  req.app.get("io")?.emit("post:changed");
  res.json({ ok: true });
});
adminRouter.patch("/reports/:id", async (req, res) => {
  if (!["Đã duyệt", "Từ chối"].includes(req.body.status))
    return res.sendStatus(400);
  const R = mongoose.model("Report");
  const report = await R.findOneAndUpdate(
    { _id: req.params.id, status: "pending" },
    { status: req.body.status },
    { new: true },
  );
  if (!report) return res.status(409).json({ error: "Đã xử lý" });
  const io = req.app.get("io");
  const approved = req.body.status === "Đã duyệt";
  const post = await Post.findById(report.post);
  const notify = async (to, message) => {
    await Notification.create({
      to,
      type: "moderation",
      message,
      post: report.post,
    });
    io.to("user:" + to).emit("notification:new");
  };
  if (approved && post) {
    post.hidden = true;
    await post.save();
    const others = await R.find({ post: post.id, status: "pending" });
    await R.updateMany(
      { post: post.id, status: "pending" },
      { status: "Đã duyệt" },
    );
    for (const other of others)
      await notify(
        other.owner,
        "Báo cáo của bạn đã được duyệt. Bài viết đã bị ẩn do vi phạm tiêu chuẩn cộng đồng.",
      );
    await notify(
      post.user,
      "Bài viết của bạn đã bị ẩn do vi phạm tiêu chuẩn cộng đồng.",
    );
    io.emit("post:changed");
  }
  await notify(
    report.owner,
    approved
      ? "Báo cáo của bạn đã được duyệt. Bài viết đã bị ẩn do vi phạm tiêu chuẩn cộng đồng."
      : "Bài viết không vi phạm tiêu chuẩn cộng đồng nên chúng tôi quyết định không duyệt báo cáo của bạn.",
  );
  io.to("admins").emit("report:update");
  res.json({ ok: true });
});
