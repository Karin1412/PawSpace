import PageHeader from "../../components/common/PageHeader";
import { useSearchParams } from "react-router-dom";
import { relativeTime } from "../../utils/relativeTime";
import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import { api } from "../Hub";
import toast from "react-hot-toast";
export default function ChatPage() {
  const [params] = useSearchParams();
  const [waiting, W] = useState(false);
  const [peer, setPeer] = useState(params.get("peer") || ""),
    [message, setMessage] = useState(""),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState(false),
    [photo, setPhoto] = useState("");
  const [picker, setPicker] = useState(false),
    [kind, setKind] = useState("emoji");
  const pickerRef = useRef(null);
  useEffect(() => {
    const close = (e) => {
      if (!pickerRef.current?.contains(e.target)) setPicker(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const qc = useQueryClient(),
    end = useRef(null);
  const { data: me } = useQuery({ queryKey: ["authUser"] });
  const { data: users = [] } = useQuery({
    queryKey: ["chatUsers"],
    queryFn: () => api("/api/messages/recent"),
  });
  const chat = useQuery({
    queryKey: ["chat", peer],
    enabled: !!peer,
    queryFn: () => api("/api/messages/conversation/" + peer),
  });
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState({});
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const socket = io({ withCredentials: true });
    socket.on("connect", () => {
      setConnected(true);
      qc.invalidateQueries({ queryKey: ["chat"] });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => setConnected(false));
    socket.on("presence:list", (ids) =>
      setPresence(Object.fromEntries(ids.map((id) => [id, { online: true }]))),
    );
    socket.on("presence:update", (p) =>
      setPresence((old) => ({ ...old, [p.id]: p })),
    );
    socket.on("message:new", () =>
      qc.invalidateQueries({ queryKey: ["chat"] }),
    );
    return () => socket.disconnect();
  }, [qc]);
  const { data: all = [] } = useQuery({
    queryKey: ["chatDirectory"],
    enabled: !!peer,
    queryFn: () => api("/api/users/users"),
  });
  const selected =
    users.find((u) => u._id === peer) || all.find((u) => u._id === peer);
  useEffect(() => {
    if (
      peer &&
      chat.data?.messages?.some((m) => m.sender?._id !== me?._id && !m.read)
    )
      api("/api/messages/read/" + peer, "POST")
        .then(() => qc.invalidateQueries({ queryKey: ["chatUsers"] }))
        .catch(() => {});
  }, [peer, chat.data, me?._id, qc]);
  const messages = chat.data?.messages || [];
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [chat.data]);
  async function send(e, sticker) {
    e.preventDefault();
    if (busy || (!message.trim() && !photo && !sticker)) return;
    setBusy(true);
    try {
      await api("/api/messages/send", "POST", {
        receiverId: peer,
        content: sticker ? "" : message.trim(),
        img: sticker || photo,
      });
      setMessage("");
      setPhoto("");
      await qc.invalidateQueries({ queryKey: ["chat", peer] });
      await qc.invalidateQueries({ queryKey: ["chatUsers"] });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="hub">
      <PageHeader
        title="Tin nhắn"
        description="Trò chuyện và kết nối với những người bạn yêu thú cưng."
      />
      <section className={"chat-layout " + (selected ? "has-peer" : "")}>
        <aside className="chat-list">
          <h2>Cuộc trò chuyện</h2>
          <div className="search-tabs">
            <button aria-pressed={!waiting} onClick={() => W(false)}>
              Tin nhắn
            </button>
            <button aria-pressed={waiting} onClick={() => W(true)}>
              Đang chờ ({users.filter((u) => u.waiting).length})
            </button>
          </div>
          <input
            placeholder="Tìm bạn bè…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {users
            .filter(
              (u) =>
                (waiting ? u.waiting : u.connected || !u.waiting) &&
                u.fullName.toLowerCase().includes(search.toLowerCase()),
            )
            .map((u) => (
              <button
                key={u._id}
                className={"chat-person " + (peer === u._id ? "selected" : "")}
                onClick={() => {
                  setPeer(u._id);
                  setMessage("");
                  setPhoto("");
                }}
              >
                <img src={u.profileImg || "/avatar-placeholder.png"} />
                <span>
                  <strong>
                    {u.fullName}{" "}
                    {u.unread > 0 && (
                      <span className="unread-pill">{u.unread}</span>
                    )}
                  </strong>
                  <small>
                    {presence[u._id]?.online && connected
                      ? "🟢 Đang hoạt động"
                      : "@" + u.username}
                  </small>
                </span>
              </button>
            ))}
        </aside>
        <div className="chat-room">
          {selected ? (
            <>
              <header className="chat-header">
                <button className="chat-back" onClick={() => setPeer("")}>
                  ‹
                </button>
                <img src={selected.profileImg || "/avatar-placeholder.png"} />
                <div>
                  <strong>{selected.fullName}</strong>
                  <small>
                    {!connected
                      ? "Không rõ trạng thái"
                      : presence[peer]?.online
                        ? "🟢 Đang hoạt động"
                        : relativeTime(
                            presence[peer]?.lastSeen || selected.lastSeen,
                            now,
                            true,
                          )}
                  </small>
                </div>
              </header>
              <div className="chat-messages">
                <small className="chat-day">Hôm nay</small>
                {messages.map((m) => (
                  <div
                    key={m._id}
                    className={
                      "chat-line " + (m.sender?._id === me?._id ? "mine" : "")
                    }
                  >
                    <img
                      src={m.sender?.profileImg || "/avatar-placeholder.png"}
                    />
                    <div className="chat-bubble">
                      {m.content}
                      {m.img && <img className="chat-photo" src={m.img} />}
                      <small>
                        {m.createdAt
                          ? new Date(m.createdAt).toLocaleTimeString("vi-VN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : ""}
                        {m.sender?._id === me?._id &&
                          (m.read ? " · Đã đọc" : " · Đã gửi")}
                      </small>
                    </div>
                  </div>
                ))}
                <div ref={end} />
              </div>
              {photo && (
                <div className="chat-preview">
                  <img src={photo} />
                  <button
                    type="button"
                    className="preview-remove"
                    aria-label="Xóa ảnh"
                    onClick={() => setPhoto("")}
                  >
                    ×
                  </button>
                </div>
              )}
              <form className="chat-compose" onSubmit={(e) => send(e)}>
                <label title="Gửi ảnh">
                  ＋
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files[0];
                      if (f) {
                        const r = new FileReader();
                        r.onload = () => setPhoto(r.result);
                        r.readAsDataURL(f);
                        e.target.value = "";
                      }
                    }}
                  />
                </label>
                <input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Nhập tin nhắn…"
                />
                <div className="picker-wrap" ref={pickerRef}>
                  <button type="button" onClick={() => setPicker(!picker)}>
                    ☺
                  </button>
                  {picker && (
                    <div className="emoji-picker">
                      <div>
                        <button type="button" onClick={() => setKind("emoji")}>
                          Emoji
                        </button>
                        <button
                          type="button"
                          onClick={() => setKind("sticker")}
                        >
                          Sticker
                        </button>
                      </div>
                      <div className="emoji-grid">
                        {kind === "emoji"
                          ? [
                              ..."😀😃😄😁😆😅😂😊😍😘😎😭😢😡😴🐶🐱🐭🐹🐰🐻🐼🐾❤️💖💕🎉🍎🍕",
                            ]
                              .filter((x) => x !== "️")
                              .map((x, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => setMessage((m) => m + x)}
                                >
                                  {x}
                                </button>
                              ))
                          : Array.from({ length: 12 }, (_, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={(e) => {
                                  send(e, `/stickers/pet${i}.svg`);
                                  setPicker(false);
                                }}
                              >
                                <img
                                  src={`/stickers/pet${i}.svg`}
                                  alt="Sticker thú cưng"
                                />
                              </button>
                            ))}
                      </div>
                    </div>
                  )}
                </div>
                <button disabled={busy} type="submit">
                  Gửi
                </button>
              </form>
            </>
          ) : (
            <div className="chat-empty">
              🐾<h2>Chọn một người bạn để trò chuyện</h2>
              <p>Chia sẻ những khoảnh khắc đáng yêu cùng nhau.</p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
