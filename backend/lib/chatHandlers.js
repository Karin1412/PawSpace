import {
  pair,
  validId,
  visibleMessages,
  unreadMessages,
  canSend,
  validateMessage,
  validNickname,
} from "./chatPolicy.js";
export function createChatHandlers({ Message, User, Preference }) {
  const validPeer = async (a, b) =>
    validId(b) &&
    String(a).toLowerCase() !== String(b).toLowerCase() &&
    (await User.exists({ _id: b, role: "user", locked: { $ne: true } }));
  const ownPref = (a, b) => Preference.findOne({ owner: a, peer: b });
  const peerPref = (a, b) => Preference.findOne({ owner: b, peer: a });
  const emit = (req, a, b, event = "message:changed") => {
    const room = req.app.get("io")?.to("user:" + a);
    if (b) room?.to("user:" + b).emit(event);
    else room?.emit(event);
  };
  const missing = (res) =>
    res
      .status(404)
      .json({ error: "Không tìm thấy cuộc trò chuyện hoặc tin nhắn" });
  const wrap = (fn) => async (req, res) => {
    try {
      return await fn(req, res);
    } catch (e) {
      console.error("Chat:", e.message);
      return res
        .status(500)
        .json({ error: "Không xử lý được tin nhắn. Vui lòng thử lại." });
    }
  };
  async function setPref(a, b, fields) {
    const filter = { owner: a, peer: b };
    try {
      await Preference.updateOne(filter, { $set: fields }, { upsert: true });
    } catch (e) {
      if (e.code !== 11000) throw e;
      await Preference.updateOne(filter, { $set: fields });
    }
  }

  const createOrUpdateConversation = wrap(async (req, res) => {
    const a = req.user.id,
      { receiverId: b, content = "", img = "" } = req.body || {};
    const invalid = validateMessage(content, img);
    if (invalid || !(await validPeer(a, b)))
      return res
        .status(400)
        .json({ error: invalid || "Tin nhắn không hợp lệ" });
    const [own, other] = await Promise.all([ownPref(a, b), peerPref(a, b)]);
    if (!canSend(own, other))
      return res
        .status(403)
        .json({ error: "Không thể gửi tin nhắn trong cuộc trò chuyện này." });
    const m = await Message.create({
      pair: pair(a, b),
      sender: a,
      receiver: b,
      content: content.trim(),
      img,
    });
    // Recheck just before broadcasting to reduce the race with a simultaneous block.
    const [nowOwn, nowOther] = await Promise.all([
      ownPref(a, b),
      peerPref(a, b),
    ]);
    if (!canSend(nowOwn, nowOther)) {
      await Message.deleteOne({ _id: m._id, sender: a });
      return res
        .status(403)
        .json({ error: "Không thể gửi tin nhắn trong cuộc trò chuyện này." });
    }
    await m.populate("sender", "username fullName profileImg");
    // Existing clients may consume the message:new payload directly.
    const payload = m.toObject ? m.toObject() : { ...m };
    delete payload.hiddenFor;
    req.app
      .get("io")
      ?.to("user:" + a)
      .to("user:" + b)
      .emit("message:new", payload);
    return res.json(m);
  });
  const getConversation = wrap(async (req, res) => {
    const a = req.user.id,
      b = req.params.receiverId;
    if (!(await validPeer(a, b))) return missing(res);
    const [own, other] = await Promise.all([ownPref(a, b), peerPref(a, b)]);
    const filter = visibleMessages(a, b, own);
    const [messages, pinned] = await Promise.all([
      Message.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(100)
        .select("-hiddenFor")
        .populate("sender", "username fullName profileImg"),
      Message.find({ ...filter, pinnedAt: { $ne: null }, recalledAt: null })
        .sort({ pinnedAt: -1, _id: -1 })
        .limit(50)
        .select("-hiddenFor")
        .populate("sender", "username fullName profileImg"),
    ]);
    return res.json({
      messages: messages.reverse(),
      pinned,
      settings: {
        nickname: own?.nickname || "",
        blocked: !!own?.blocked,
        pinned: !!own?.pinnedAt,
        canSend: canSend(own, other),
      },
    });
  });
  const getRecentChats = wrap(async (req, res) => {
    const a = req.user.id;
    const [peers, prefs] = await Promise.all([
      User.find({
        role: "user",
        locked: { $ne: true },
        _id: { $ne: a },
      }).select("username fullName profileImg lastSeen followers following"),
      Preference.find({ owner: a }),
    ]);
    const byPeer = new Map(prefs.map((p) => [String(p.peer), p]));
    const result = [];
    for (const u of peers) {
      const p = pair(a, u.id),
        pref = byPeer.get(u.id);
      const friend =
        u.followers.some((x) => String(x) === a) &&
        u.following.some((x) => String(x) === a);
      const filter = visibleMessages(a, u.id, pref);
      const [last, sent, received, visibleReceived, unread] = await Promise.all(
        [
          Message.findOne(filter).sort({ createdAt: -1, _id: -1 }),
          Message.exists({ pair: p, sender: a }),
          Message.exists({ pair: p, sender: u.id }),
          Message.exists({ ...filter, sender: u.id, recalledAt: null }),
          Message.countDocuments(unreadMessages(a, u.id, pref)),
        ],
      );
      const connected = friend || !!(sent && received);
      if (
        (!connected && !last && !pref?.pinnedAt) ||
        (pref?.clearedAt && !last && !pref?.pinnedAt)
      )
        continue;
      result.push({
        _id: u.id,
        username: u.username,
        fullName: u.fullName,
        profileImg: u.profileImg,
        lastSeen: u.lastSeen,
        nickname: pref?.nickname || "",
        blocked: !!pref?.blocked,
        pinnedAt: pref?.pinnedAt || null,
        connected,
        waiting: !connected && !!visibleReceived,
        unread,
        lastAt: last?.createdAt,
        lastText: last?.recalledAt ? "Tin nhắn đã thu hồi" : last?.content,
      });
    }
    return res.json(
      result.sort(
        (a, b) =>
          Number(!!b.pinnedAt) - Number(!!a.pinnedAt) ||
          new Date(b.pinnedAt || 0) - new Date(a.pinnedAt || 0) ||
          new Date(b.lastAt || 0) - new Date(a.lastAt || 0),
      ),
    );
  });
  const markRead = wrap(async (req, res) => {
    const a = req.user.id,
      b = req.params.receiverId;
    if (!(await validPeer(a, b))) return missing(res);
    const result = await Message.updateMany(
      unreadMessages(a, b, await ownPref(a, b)),
      { $set: { read: true } },
    );
    if (result.modifiedCount) emit(req, a, b, "message:read");
    return res.json({ ok: true });
  });
  const updateSettings = wrap(async (req, res) => {
    const a = req.user.id,
      b = req.params.receiverId,
      body = req.body || {};
    if (!(await validPeer(a, b))) return missing(res);
    const fields = {};
    if (Object.hasOwn(body, "nickname")) {
      if (!validNickname(body.nickname))
        return res.status(400).json({ error: "Biệt danh tối đa 60 ký tự" });
      fields.nickname = body.nickname.trim();
    }
    if (Object.hasOwn(body, "blocked")) {
      if (typeof body.blocked !== "boolean")
        return res.status(400).json({ error: "Trạng thái chặn không hợp lệ" });
      fields.blocked = body.blocked;
    }
    if (Object.hasOwn(body, "pinned")) {
      if (typeof body.pinned !== "boolean")
        return res.status(400).json({ error: "Trạng thái ghim không hợp lệ" });
      fields.pinnedAt = body.pinned ? new Date() : null;
    }
    if (!Object.keys(fields).length)
      return res.status(400).json({ error: "Không có thay đổi" });
    await setPref(a, b, fields);
    // Nicknames are private; only notify the other side when blocking changes.
    emit(req, a, Object.hasOwn(fields, "blocked") ? b : null);
    return res.json({ ok: true });
  });
  const clearConversation = wrap(async (req, res) => {
    const a = req.user.id,
      b = req.params.receiverId;
    if (!(await validPeer(a, b))) return missing(res);
    await setPref(a, b, { clearedAt: new Date(), pinnedAt: null });
    emit(req, a);
    return res.json({ ok: true });
  });
  const messageAction = wrap(async (req, res) => {
    const a = req.user.id,
      b = req.params.receiverId,
      id = req.params.messageId;
    if (!validId(id) || !(await validPeer(a, b))) return missing(res);
    const filter = { ...visibleMessages(a, b, await ownPref(a, b)), _id: id };
    const action = req.body?.action;
    let result;
    if (action === "hide") {
      result = await Message.updateOne(filter, { $addToSet: { hiddenFor: a } });
    } else if (action === "recall") {
      result = await Message.updateOne(
        { ...filter, sender: a, recalledAt: null },
        {
          $set: {
            content: "",
            img: "",
            recalledAt: new Date(),
            pinnedAt: null,
          },
        },
      );
    } else if (action === "pin" || action === "unpin") {
      result = await Message.updateOne(
        { ...filter, recalledAt: null },
        { $set: { pinnedAt: action === "pin" ? new Date() : null } },
      );
    } else return res.status(400).json({ error: "Thao tác không hợp lệ" });
    if (!result.matchedCount) return missing(res);
    emit(req, a, action === "hide" ? null : b);
    return res.json({ ok: true });
  });

  return {
    createOrUpdateConversation,
    getConversation,
    getRecentChats,
    markRead,
    updateSettings,
    clearConversation,
    messageAction,
  };
}
