import Message from "../models/message.js";
import User from "../models/user.model.js";
import mongoose from "mongoose";
const pair = (a, b) => [String(a), String(b)].sort().join(":");
const validPeer = async (a, b) =>
  mongoose.isValidObjectId(b) &&
  String(a) !== String(b) &&
  (await User.exists({ _id: b, role: "user", locked: { $ne: true } }));
export async function createOrUpdateConversation(req, res) {
  try {
    const a = req.user.id,
      { receiverId: b, content = "", img = "" } = req.body;
    if (
      !(await validPeer(a, b)) ||
      typeof content !== "string" ||
      content.length > 2000 ||
      typeof img !== "string" ||
      (!content.trim() && !img)
    )
      return res.status(400).json({ error: "Tin nhắn không hợp lệ" });
    if (
      img &&
      !/^\/stickers\/pet(?:[0-9]|1[01])\.svg$/.test(img) &&
      !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(img)
    )
      return res.status(400).json({ error: "Ảnh không hợp lệ" });
    if (img.length > 2000000)
      return res.status(400).json({ error: "Ảnh quá lớn" });
    const m = await Message.create({
      pair: pair(a, b),
      sender: a,
      receiver: b,
      content: content.trim(),
      img,
    });
    await m.populate("sender", "username fullName profileImg");
    req.app
      .get("io")
      .to("user:" + a)
      .to("user:" + b)
      .emit("message:new", m);
    res.json(m);
  } catch (e) {
    res.status(500).json({ error: "Không gửi được tin nhắn" });
  }
}
export async function getConversation(req, res) {
  try {
    const a = req.user.id,
      b = req.params.receiverId;
    if (!(await validPeer(a, b)))
      return res.status(404).json({ error: "Không tìm thấy người dùng" });
    const messages = await Message.find({ pair: pair(a, b) })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("sender", "username fullName profileImg");
    res.json({ messages: messages.reverse() });
  } catch (e) {
    res.status(500).json({ error: "Không tải được tin nhắn" });
  }
}
export async function getRecentChats(req, res) {
  const a = req.user.id;
  const peers = await User.find({
    role: "user",
    locked: { $ne: true },
    _id: { $ne: a },
  }).select("username fullName profileImg lastSeen followers following");
  const result = [];
  for (const u of peers) {
    const p = pair(a, u.id);
    const friend =
      u.followers.some((x) => String(x) === a) &&
      u.following.some((x) => String(x) === a);
    const last = await Message.findOne({ pair: p }).sort("-createdAt");
    const sent = await Message.exists({ pair: p, sender: a });
    const received = await Message.exists({ pair: p, sender: u.id });
    const connected = friend || !!(sent && received);
    if (!connected && !last) continue;
    const unread = await Message.countDocuments({
      pair: p,
      receiver: a,
      read: { $ne: true },
    });
    result.push({
      _id: u.id,
      username: u.username,
      fullName: u.fullName,
      profileImg: u.profileImg,
      lastSeen: u.lastSeen,
      connected,
      waiting: !connected && !!received,
      unread,
      lastAt: last?.createdAt,
      lastText: last?.content,
    });
  }
  res.json(
    result.sort((a, b) => new Date(b.lastAt || 0) - new Date(a.lastAt || 0)),
  );
}
export async function markRead(req, res) {
  await Message.updateMany(
    {
      pair: pair(req.user.id, req.params.receiverId),
      receiver: req.user.id,
      read: { $ne: true },
    },
    { $set: { read: true } },
  );
  req.app
    .get("io")
    .to("user:" + req.user.id)
    .to("user:" + req.params.receiverId)
    .emit("message:read");
  res.json({ ok: true });
}
