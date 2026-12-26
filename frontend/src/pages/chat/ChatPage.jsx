import PageHeader from "../../components/common/PageHeader";
import { useSearchParams } from "react-router-dom";
import { relativeTime } from "../../utils/relativeTime";
import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import {
  FaPaperPlane,
  FaThumbtack,
  FaEllipsisH,
  FaCog,
  FaBan,
  FaPen,
  FaTrash,
  FaUndo,
  FaTimes,
  FaImage,
  FaRegSmile,
} from "react-icons/fa";
import { api } from "../Hub";
import toast from "react-hot-toast";
import "./chat-upgrade.css";

const emojis = Array.from(
  "😀😃😄😁😆😅😂😊😍😘😎😭😢😡😴🐶🐱🐭🐹🐰🐻🐼🐾❤️💖💕🎉🍎🍕",
).filter((x) => x !== "️");
const avatar = (u) => u?.profileImg || "/avatar-placeholder.png";
const preview = (m) =>
  m.recalledAt ? "Tin nhắn đã thu hồi" : m.content || "Hình ảnh / sticker";

export default function ChatPage() {
  const [params, setParams] = useSearchParams();
  const [waiting, setWaiting] = useState(false);
  const [peer, setPeer] = useState(params.get("peer") || "");
  const [message, setMessage] = useState(""),
    [search, setSearch] = useState(""),
    [photo, setPhoto] = useState("");
  const [busy, setBusy] = useState(false),
    [picker, setPicker] = useState(false),
    [kind, setKind] = useState("emoji");
  const [menu, setMenu] = useState(null),
    [modal, setModal] = useState(null),
    [nickname, setNickname] = useState("");
  const [connected, setConnected] = useState(false),
    [presence, setPresence] = useState({}),
    [now, setNow] = useState(Date.now());
  const pickerRef = useRef(null),
    menuRef = useRef(null),
    modalRef = useRef(null),
    end = useRef(null),
    lock = useRef(false),
    peerRef = useRef(peer);
  const qc = useQueryClient();
  const { data: me } = useQuery({ queryKey: ["authUser"] });
  const recent = useQuery({
    queryKey: ["chatUsers"],
    queryFn: () => api("/api/messages/recent"),
  });
  const users = Array.isArray(recent.data) ? recent.data : [];
  const chat = useQuery({
    queryKey: ["chat", me?._id, peer],
    enabled: !!peer && !!me?._id,
    queryFn: () => api("/api/messages/conversation/" + peer),
  });
  const { data: directory = [] } = useQuery({
    queryKey: ["chatDirectory", me?._id],
    enabled: !!peer,
    queryFn: () => api("/api/users/users"),
  });
  const selected =
    users.find((u) => u._id === peer) ||
    (Array.isArray(directory) ? directory.find((u) => u._id === peer) : null);
  const settings = chat.data?.settings || {};
  const messages = chat.data?.messages || [];
  const pinned = chat.data?.pinned || [];
  const pinnedSender = (m) =>
    m.sender?._id && m.sender._id === me?._id
      ? "Bạn"
      : m.sender?.fullName || m.sender?.username || "Người dùng";
  const pinnedPreview = (m) => pinnedSender(m) + ": " + preview(m);
  const ready = !!chat.data && settings.canSend === true && !chat.isError;
  const name =
    settings.nickname ||
    selected?.nickname ||
    selected?.fullName ||
    "Cuộc trò chuyện";

  useEffect(() => {
    peerRef.current = peer;
    setMessage("");
    setPhoto("");
    setPicker(false);
    setMenu(null);
    setModal(null);
  }, [peer]);
  useEffect(() => {
    const next = params.get("peer") || "";
    setPeer(next);
  }, [params]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const s = io({ withCredentials: true });
    const refresh = () => {
      qc.invalidateQueries({ queryKey: ["chat"] });
      qc.invalidateQueries({ queryKey: ["chatUsers"] });
    };
    s.on("connect", () => {
      setConnected(true);
      refresh();
    });
    s.on("disconnect", () => setConnected(false));
    s.on("connect_error", () => setConnected(false));
    s.on("presence:list", (ids) =>
      setPresence(Object.fromEntries(ids.map((id) => [id, { online: true }]))),
    );
    s.on("presence:update", (p) =>
      setPresence((old) => ({ ...old, [p.id]: p })),
    );
    for (const event of ["message:new", "message:read", "message:changed"])
      s.on(event, refresh);
    return () => s.disconnect();
  }, [qc]);
  useEffect(() => {
    const outside = (e) => {
      if (!pickerRef.current?.contains(e.target)) setPicker(false);
      if (!menuRef.current?.contains(e.target)) setMenu(null);
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        setMenu(null);
        setPicker(false);
        if (!lock.current) setModal(null);
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  useEffect(() => {
    if (menu) menuRef.current?.querySelector("button")?.focus();
  }, [menu]);
  useEffect(() => {
    if (modal && !modalRef.current?.open) modalRef.current?.showModal();
    else if (!modal && modalRef.current?.open) modalRef.current.close();
  }, [modal]);
  useEffect(() => {
    if (
      peer &&
      me?._id &&
      chat.data?.messages?.some(
        (m) => m.sender?._id !== me._id && !m.read && !m.recalledAt,
      )
    ) {
      api("/api/messages/read/" + peer, "POST")
        .then(() => qc.invalidateQueries({ queryKey: ["chatUsers"] }))
        .catch(() => {});
    }
  }, [peer, chat.data, me?._id, qc]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [peer, messages.at(-1)?._id]);

  function select(id) {
    if (lock.current) return;
    setPeer(id);
    setParams(id ? { peer: id } : {});
  }
  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["chat"] }),
      qc.invalidateQueries({ queryKey: ["chatUsers"] }),
    ]);
  }
  async function run(work) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      await work();
      await refresh();
      return true;
    } catch (e) {
      toast.error(e.message);
      await refresh();
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function send(e, sticker) {
    e?.preventDefault();
    if (!ready || !peer || (!message.trim() && !photo && !sticker)) return;
    const target = peer;
    if (
      await run(() =>
        api("/api/messages/send", "POST", {
          receiverId: target,
          content: sticker ? "" : message.trim(),
          img: sticker || photo,
        }),
      )
    ) {
      if (peerRef.current === target) {
        setMessage("");
        setPhoto("");
      }
    }
  }
  function openMenu(e, type, item) {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.type === "contextmenu" ? e.clientX : rect.right - 215;
    const y = e.type === "contextmenu" ? e.clientY : rect.bottom + 5;
    setMenu({
      type,
      item,
      x: Math.max(8, Math.min(x, window.innerWidth - 232)),
      y: Math.max(8, Math.min(y, window.innerHeight - 260)),
    });
  }
  async function updateSettings(id, fields) {
    setMenu(null);
    return run(() => api("/api/messages/settings/" + id, "PATCH", fields));
  }
  async function action(id, m, action) {
    setMenu(null);
    return run(() =>
      api("/api/messages/conversation/" + id + "/messages/" + m._id, "PATCH", {
        action,
      }),
    );
  }
  function confirm(kind, id, m) {
    setMenu(null);
    setModal({ kind, id, m });
  }
  async function submitModal(e) {
    e.preventDefault();
    if (!modal || busy) return;
    const { kind, id, m } = modal;
    let ok = false;
    if (kind === "nickname")
      ok = await updateSettings(id, { nickname: nickname.trim() });
    else if (kind === "clear") {
      ok = await run(() => api("/api/messages/conversation/" + id, "DELETE"));
      if (ok && peerRef.current === id) select("");
    } else if (kind === "block")
      ok = await updateSettings(id, { blocked: true });
    else if (kind === "recall" || kind === "hide")
      ok = await action(id, m, kind);
    if (ok) {
      setModal(null);
      toast.success("Đã cập nhật");
    }
  }
  function scrollTo(m) {
    const el = document.getElementById("message-" + m._id);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.classList.remove("chat-flash");
      requestAnimationFrame(() => el.classList.add("chat-flash"));
    } else
      toast(
        "Tin nhắn ghim cũ hơn 100 tin gần nhất. Nội dung vẫn hiển thị trong mục ghim.",
      );
  }
  const list = users.filter(
    (u) =>
      (waiting ? u.waiting : !u.waiting) &&
      [u.nickname, u.fullName, u.username].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
  );
  const menuItem = (label, Icon, fn, danger = false) => (
    <button
      type="button"
      className={danger ? "danger" : ""}
      onClick={fn}
      disabled={busy}
    >
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
  const modalCopy = {
    nickname: [
      "Đặt biệt danh",
      "Chỉ bạn nhìn thấy biệt danh này. Để trống để dùng tên gốc.",
    ],
    clear: [
      "Xóa cuộc trò chuyện?",
      "Lịch sử hiện tại sẽ bị ẩn ở tài khoản của bạn. Người kia vẫn giữ lịch sử của họ.",
    ],
    block: [
      "Chặn tin nhắn?",
      "Hai bên sẽ không thể gửi tin nhắn mới cho nhau cho đến khi bạn bỏ chặn. Follow không thay đổi.",
    ],
    recall: [
      "Thu hồi tin nhắn?",
      "Nội dung và ảnh sẽ bị xóa khỏi cuộc trò chuyện của cả hai bên.",
    ],
    hide: [
      "Xóa tin nhắn phía bạn?",
      "Tin nhắn chỉ biến mất trên tài khoản của bạn.",
    ],
  };

  return (
    <main className="hub">
      <PageHeader
        title="Tin nhắn"
        description="Trò chuyện và kết nối với những người bạn yêu thú cưng."
      />
      <section
        className={"chat-layout chat-upgrade " + (peer ? "has-peer" : "")}
      >
        <aside className="chat-list">
          <h2>Cuộc trò chuyện</h2>
          <div className="search-tabs">
            <button aria-pressed={!waiting} onClick={() => setWaiting(false)}>
              Tin nhắn
            </button>
            <button aria-pressed={waiting} onClick={() => setWaiting(true)}>
              Đang chờ ({users.filter((u) => u.waiting).length})
            </button>
          </div>
          <input
            placeholder="Tìm bạn bè…"
            aria-label="Tìm cuộc trò chuyện"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {recent.isError && (
            <p className="chat-inline-error">
              Không tải được tin nhắn.{" "}
              <button onClick={() => recent.refetch()}>Thử lại</button>
            </p>
          )}
          {!recent.isLoading && !list.length && (
            <p className="chat-list-empty">Không có cuộc trò chuyện.</p>
          )}
          {list.map((u) => (
            <div
              key={u._id}
              className={
                "chat-person-row " + (peer === u._id ? "selected" : "")
              }
              onContextMenu={(e) => openMenu(e, "person", u)}
            >
              <button
                type="button"
                className="chat-person"
                disabled={busy}
                onClick={() => select(u._id)}
              >
                <img src={avatar(u)} alt="" />
                <span className="chat-person-text">
                  <strong>
                    {u.pinnedAt && <FaThumbtack className="chat-pin-icon" />}
                    {u.nickname || u.fullName}
                  </strong>
                  <small>
                    {u.blocked
                      ? "Đã chặn"
                      : presence[u._id]?.online && connected
                        ? "🟢 Đang hoạt động"
                        : u.lastText || "@" + u.username}
                  </small>
                </span>
                {u.unread > 0 && (
                  <span className="unread-pill">{u.unread}</span>
                )}
              </button>
              <button
                type="button"
                className="chat-more"
                title="Tùy chọn cuộc trò chuyện"
                aria-label={"Tùy chọn " + (u.nickname || u.fullName)}
                onClick={(e) => openMenu(e, "person", u)}
              >
                <FaEllipsisH />
              </button>
            </div>
          ))}
        </aside>
        <div className="chat-room">
          {peer && selected ? (
            <>
              <header className="chat-header">
                <button
                  className="chat-back"
                  disabled={busy}
                  onClick={() => select("")}
                  aria-label="Quay lại"
                >
                  ‹
                </button>
                <img src={avatar(selected)} alt="" />
                <div className="chat-header-name">
                  <strong>{name}</strong>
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
                <button
                  type="button"
                  className="chat-gear"
                  onClick={(e) =>
                    openMenu(e, "room", { ...selected, ...settings, _id: peer })
                  }
                  aria-label="Tùy chọn cuộc trò chuyện"
                >
                  <FaCog />
                </button>
              </header>
              {pinned.length > 0 && (
                <details className="chat-pinned">
                  <summary>
                    <FaThumbtack />
                    <span>
                      <strong>Tin nhắn đã ghim ({pinned.length})</strong>
                      <small title={pinnedPreview(pinned[0])}>
                        <b>{pinnedSender(pinned[0])}:</b> {preview(pinned[0])}
                      </small>
                    </span>
                  </summary>
                  <div className="chat-pinned-list">
                    {pinned.map((m) => (
                      <div key={m._id}>
                        <button
                          type="button"
                          onClick={() => scrollTo(m)}
                          title={pinnedPreview(m)}
                        >
                          <b>{pinnedSender(m)}:</b> {preview(m)}
                        </button>
                        <button
                          type="button"
                          className="chat-more"
                          disabled={busy}
                          aria-label="Bỏ ghim tin nhắn"
                          onClick={() => action(peer, m, "unpin")}
                        >
                          <FaTimes />
                        </button>
                      </div>
                    ))}
                  </div>
                </details>
              )}
              <div className="chat-messages">
                {chat.isLoading && (
                  <p className="chat-list-empty">Đang tải tin nhắn…</p>
                )}
                {chat.isError && (
                  <p className="chat-inline-error">
                    Không tải được cuộc trò chuyện.{" "}
                    <button onClick={() => chat.refetch()}>Thử lại</button>
                  </p>
                )}
                {!chat.isLoading && !chat.isError && !messages.length && (
                  <p className="chat-list-empty">
                    Bắt đầu cuộc trò chuyện bằng một lời chào.
                  </p>
                )}
                {messages.map((m, i) => (
                  <div key={m._id} className="chat-message-group">
                    {(i === 0 ||
                      new Date(m.createdAt).toDateString() !==
                        new Date(messages[i - 1].createdAt).toDateString()) && (
                      <small className="chat-day">
                        {new Date(m.createdAt).toLocaleDateString("vi-VN")}
                      </small>
                    )}
                    <div
                      id={"message-" + m._id}
                      className={
                        "chat-line " + (m.sender?._id === me?._id ? "mine" : "")
                      }
                      onContextMenu={(e) => openMenu(e, "message", m)}
                    >
                      <img src={avatar(m.sender)} alt="" />
                      <div
                        className={
                          "chat-bubble " + (m.recalledAt ? "recalled" : "")
                        }
                      >
                        {m.pinnedAt && !m.recalledAt && (
                          <span className="chat-pin-label">
                            <FaThumbtack /> Đã ghim
                          </span>
                        )}
                        {m.recalledAt ? (
                          "Tin nhắn đã thu hồi"
                        ) : (
                          <>
                            {m.content}
                            {m.img && (
                              <img
                                className="chat-photo"
                                src={m.img}
                                alt="Ảnh tin nhắn"
                              />
                            )}
                          </>
                        )}
                        <small>
                          {m.createdAt
                            ? new Date(m.createdAt).toLocaleTimeString(
                                "vi-VN",
                                { hour: "2-digit", minute: "2-digit" },
                              )
                            : ""}
                          {m.sender?._id === me?._id &&
                            !m.recalledAt &&
                            (m.read ? " · Đã đọc" : " · Đã gửi")}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="chat-more message-more"
                        title="Tùy chọn tin nhắn"
                        aria-label="Tùy chọn tin nhắn"
                        onClick={(e) => openMenu(e, "message", m)}
                      >
                        <FaEllipsisH />
                      </button>
                    </div>
                  </div>
                ))}
                <div ref={end} />
              </div>
              {!ready && !chat.isLoading && !chat.isError && (
                <div className="chat-blocked">
                  {settings.blocked ? (
                    <>
                      <FaBan /> Bạn đã chặn tin nhắn.{" "}
                      <button
                        disabled={busy}
                        onClick={() => updateSettings(peer, { blocked: false })}
                      >
                        Bỏ chặn
                      </button>
                    </>
                  ) : (
                    "Không thể gửi tin nhắn trong cuộc trò chuyện này."
                  )}
                </div>
              )}
              {photo && ready && (
                <div className="chat-preview">
                  <img src={photo} alt="Ảnh chuẩn bị gửi" />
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
              {ready && (
                <form className="chat-compose" onSubmit={(e) => send(e)}>
                  <label title="Gửi ảnh" className="chat-attach">
                    <FaImage />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      hidden
                      disabled={busy}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          if (f.size > 1400000) {
                            toast.error("Ảnh quá lớn");
                          } else {
                            const target = peer;
                            const r = new FileReader();
                            r.onload = () => {
                              if (peerRef.current === target)
                                setPhoto(r.result);
                            };
                            r.readAsDataURL(f);
                          }
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Nhập tin nhắn…"
                    aria-label="Tin nhắn"
                    maxLength={2000}
                    disabled={busy}
                  />
                  <div className="picker-wrap" ref={pickerRef}>
                    <button
                      type="button"
                      aria-label="Emoji và sticker"
                      disabled={busy}
                      onClick={() => setPicker((v) => !v)}
                    >
                      <FaRegSmile />
                    </button>
                    {picker && (
                      <div className="emoji-picker">
                        <div>
                          <button
                            type="button"
                            onClick={() => setKind("emoji")}
                          >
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
                            ? emojis.map((x, i) => (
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
                                    send(e, "/stickers/pet" + i + ".svg");
                                    setPicker(false);
                                  }}
                                >
                                  <img
                                    src={"/stickers/pet" + i + ".svg"}
                                    alt="Sticker thú cưng"
                                  />
                                </button>
                              ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <button
                    className="chat-send-icon"
                    disabled={busy || (!message.trim() && !photo)}
                    type="submit"
                    title="Gửi tin nhắn"
                    aria-label="Gửi tin nhắn"
                  >
                    <FaPaperPlane />
                  </button>
                </form>
              )}
            </>
          ) : (
            <div className="chat-empty">
              {peer ? (
                <>
                  <button className="chat-back" onClick={() => select("")}>
                    ‹ Quay lại
                  </button>
                  <p>Đang tìm người dùng…</p>
                </>
              ) : (
                <>
                  🐾<h2>Chọn một người bạn để trò chuyện</h2>
                  <p>Chia sẻ những khoảnh khắc đáng yêu cùng nhau.</p>
                </>
              )}
            </div>
          )}
        </div>
      </section>
      {menu && (
        <div
          ref={menuRef}
          className="chat-context-menu"
          role="group"
          aria-label="Tùy chọn"
          style={{ left: menu.x, top: menu.y }}
        >
          {menu.type === "message" ? (
            <>
              {!menu.item.recalledAt &&
                menuItem(
                  menu.item.pinnedAt ? "Bỏ ghim tin nhắn" : "Ghim tin nhắn",
                  FaThumbtack,
                  () =>
                    action(
                      peer,
                      menu.item,
                      menu.item.pinnedAt ? "unpin" : "pin",
                    ),
                )}
              {!menu.item.recalledAt &&
                menu.item.sender?._id === me?._id &&
                menuItem(
                  "Thu hồi tin nhắn",
                  FaUndo,
                  () => confirm("recall", peer, menu.item),
                  true,
                )}
              {menuItem(
                "Xóa phía bạn",
                FaTrash,
                () => confirm("hide", peer, menu.item),
                true,
              )}
            </>
          ) : (
            <>
              {menuItem(
                menu.item.pinned || menu.item.pinnedAt
                  ? "Bỏ ghim cuộc trò chuyện"
                  : "Ghim cuộc trò chuyện",
                FaThumbtack,
                () =>
                  updateSettings(menu.item._id, {
                    pinned: !(menu.item.pinned || menu.item.pinnedAt),
                  }),
              )}
              {menuItem("Đặt biệt danh", FaPen, () => {
                setNickname(menu.item.nickname || "");
                confirm("nickname", menu.item._id);
              })}
              {menuItem(
                menu.item.blocked ? "Bỏ chặn tin nhắn" : "Chặn tin nhắn",
                FaBan,
                () =>
                  menu.item.blocked
                    ? updateSettings(menu.item._id, { blocked: false })
                    : confirm("block", menu.item._id),
                !menu.item.blocked,
              )}
              {menuItem(
                "Xóa cuộc trò chuyện",
                FaTrash,
                () => confirm("clear", menu.item._id),
                true,
              )}
            </>
          )}
        </div>
      )}
      <dialog
        className="chat-dialog"
        ref={modalRef}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) setModal(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) setModal(null);
        }}
      >
        {modal && (
          <form className="chat-dialog-body" onSubmit={submitModal}>
            <h2>{modalCopy[modal.kind][0]}</h2>
            <p>{modalCopy[modal.kind][1]}</p>
            {modal.kind === "nickname" && (
              <input
                autoFocus
                maxLength={60}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Biệt danh"
                aria-label="Biệt danh"
              />
            )}
            <div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setModal(null)}
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className={modal.kind === "nickname" ? "primary" : "danger"}
              >
                {busy
                  ? "Đang xử lý…"
                  : modal.kind === "nickname"
                    ? "Lưu"
                    : "Xác nhận"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </main>
  );
}
