// AI gateway. Only the authenticated owner is used for data access.
// Dependency injection keeps HTTP/validation logic testable without MongoDB.
const LIMIT = 30;
const OFFLINE = "Paw AI chưa khả dụng. Hãy khởi động AI Service rồi thử lại.";

export function createAiHandlers({
  Turn,
  Conversation,
  fetchImpl = globalThis.fetch,
  baseUrl = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000",
  timeoutMs = 15000,
}) {
  const base = baseUrl.replace(/\/+$/, "");
  async function request(path, options = {}) {
    const response = await fetchImpl(base + path, {
      ...options,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
      headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) throw Error("AI upstream rejected request");
    return response.json();
  }
  const status = async (_req, res) => {
    try {
      const result = await request("/health");
      if (result?.ok !== true) throw Error("AI unavailable");
      return res.json({ available: true });
    } catch {
      return res.json({ available: false });
    }
  };
  const validId = (value) =>
    typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
  const active = (req) => ({
    _id: req.params.id,
    owner: req.user.id,
    deleted: false,
  });
  const turnFilter = (conversation) => ({
    owner: conversation.owner,
    conversation: conversation.legacy ? null : conversation._id,
  });
  const missing = (res) =>
    res.status(404).json({ error: "Cuộc trò chuyện không tồn tại." });
  async function lookup(req) {
    return validId(req.params?.id) ? Conversation.findOne(active(req)) : null;
  }

  // Old AITurn records have no conversation. Present them as one existing conversation
  // without rewriting or truncating them. A deleted legacy marker prevents resurrection.
  const list = async (req, res) => {
    const owner = req.user.id;
    if (await Turn.exists({ owner, conversation: null })) {
      try {
        await Conversation.updateOne(
          { owner, legacy: true },
          {
            $setOnInsert: {
              owner,
              legacy: true,
              deleted: false,
              autoTitle: false,
              title: "Lịch sử trước đây",
              lastActivity: new Date(),
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          },
          { upsert: true, timestamps: false },
        );
      } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }
    return res.json(
      await Conversation.find({ owner, deleted: false }).sort({
        lastActivity: -1,
        _id: -1,
      }),
    );
  };
  const create = async (req, res) => {
    const conversation = await Conversation.create({
      owner: req.user.id,
      title: "Cuộc trò chuyện mới",
      autoTitle: true,
    });
    return res.status(201).json(conversation);
  };
  const rename = async (req, res) => {
    const title =
      typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title || title.length > 100)
      return res.status(400).json({ error: "Tên phải có từ 1 đến 100 ký tự." });
    if (!validId(req.params?.id)) return missing(res);
    const updated = await Conversation.findOneAndUpdate(
      active(req),
      { $set: { title, autoTitle: false } },
      { new: true },
    );
    return updated ? res.json(updated) : missing(res);
  };
  const remove = async (req, res) => {
    if (!validId(req.params?.id)) return missing(res);
    // Hide first, then remove turn content. An in-flight ask checks the marker
    // after inserting and removes its own turn if deletion won the race.
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.id, owner: req.user.id },
      { $set: { deleted: true, title: "Đã xóa", autoTitle: false } },
      { new: true },
    );
    if (!conversation) return missing(res);
    await Turn.deleteMany(turnFilter(conversation));
    return res.json({ ok: true });
  };
  const history = async (req, res) => {
    const conversation = await lookup(req);
    if (!conversation) return missing(res);
    const before = req.query?.before;
    if (before !== undefined && !validId(before))
      return res.status(400).json({ error: "Mốc lịch sử không hợp lệ." });
    const rows = await Turn.find({
      ...turnFilter(conversation),
      ...(before ? { _id: { $lt: before } } : {}),
    })
      .sort({ _id: -1 })
      .limit(LIMIT + 1);
    const turns = rows.slice(0, LIMIT);
    return res.json({
      turns,
      nextCursor: rows.length > LIMIT ? String(turns.at(-1)._id) : null,
    });
  };
  const ask = async (req, res) => {
    const question =
      typeof req.body?.question === "string" ? req.body.question.trim() : "";
    if (!question || question.length > 1500) {
      return res
        .status(400)
        .json({ error: "Câu hỏi phải có từ 1 đến 1500 ký tự." });
    }
    const conversation = await lookup(req);
    if (!conversation) return missing(res);
    let result;
    try {
      result = await request("/ask", {
        method: "POST",
        body: JSON.stringify({ question }),
      });
      if (
        typeof result?.answer !== "string" ||
        !result.answer.trim() ||
        result.answer.length > 16000 ||
        !Array.isArray(result.sources) ||
        result.sources.length > 50 ||
        result.sources.some((s) => typeof s !== "string" || s.length > 2000)
      ) {
        throw Error("Invalid AI response");
      }
    } catch {
      return res.status(503).json({ error: OFFLINE });
    }
    const turn = await Turn.create({
      ...turnFilter(conversation),
      question,
      answer: result.answer,
      sources: result.sources,
    });
    const touched = await Conversation.findOneAndUpdate(
      active(req),
      { $max: { lastActivity: new Date() } },
      { new: true },
    );
    if (!touched) {
      await Turn.deleteOne({ _id: turn._id, owner: req.user.id });
      return missing(res);
    }
    if (touched.autoTitle) {
      // Conditional update never overwrites a manual rename.
      await Conversation.updateOne(
        { ...active(req), autoTitle: true },
        {
          $set: {
            title:
              question.length > 60 ? question.slice(0, 59) + "…" : question,
            autoTitle: false,
          },
        },
      );
    }
    return res.status(201).json(turn);
  };
  return { status, list, create, rename, remove, history, ask };
}
