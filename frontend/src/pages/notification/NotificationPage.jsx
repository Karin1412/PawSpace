import PageHeader from "../../components/common/PageHeader";
import { apiFetch } from "../../utils/apiFetch.js";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { relativeTime } from "../../utils/relativeTime";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { FaHeart, FaUser, FaComment, FaShieldAlt } from "react-icons/fa";
export default function NotificationPage() {
  const qc = useQueryClient();
  const { data: me } = useQuery({ queryKey: ["authUser"] });
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(null);
  const [handled, setHandled] = useState({});
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    const s = io();
    s.on("notification:new", () =>
      qc.invalidateQueries({ queryKey: ["notifications"] }),
    );
    return () => {
      clearInterval(t);
      s.disconnect();
    };
  }, [qc]);
  const q = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const r = await apiFetch("/api/notifications");
      if (!r.ok) throw Error("Không thể tải thông báo");
      return r.json();
    },
  });
  const clear = useMutation({
    mutationFn: async () => {
      const r = await apiFetch("/api/notifications", { method: "DELETE" });
      if (!r.ok) throw Error("Không thể xóa thông báo");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (e) => toast.error(e.message),
  });
  async function respond(n, accept) {
    setBusy(n._id);
    try {
      const r = await apiFetch(`/api/users/requests/${n.from._id}`, {
        method: "POST",
        body: JSON.stringify({ accept }),
      });
      if (!r.ok) throw Error("Yêu cầu không còn khả dụng");
      setHandled((v) => ({
        ...v,
        [n._id]: accept ? "Đã chấp nhận" : "Đã từ chối",
      }));
      await qc.invalidateQueries({ queryKey: ["authUser"] });
      qc.invalidateQueries({ queryKey: ["userProfile"] });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  }
  return (
    <main className="hub min-h-screen">
      <PageHeader
        title="Thông báo"
        description="Cập nhật những tương tác và hoạt động mới nhất."
        actions={
          <details className="notice-menu">
            <summary aria-label="Cài đặt thông báo">⚙</summary>
            <button
              onClick={() => {
                if (confirm("Xóa tất cả thông báo?")) clear.mutate();
              }}
            >
              Xóa tất cả thông báo
            </button>
          </details>
        }
      />
      {q.isLoading && <p className="p-4">Đang tải…</p>}
      {q.isError && <p className="p-4">Không thể tải thông báo</p>}
      {q.data?.length === 0 && <p className="p-4">Chưa có thông báo</p>}
      {q.data?.map((n) => {
        const interaction = ["like", "comment", "moderation"].includes(n.type);
        const target = interaction
          ? `/posts/${n.post?._id || n.post || "unavailable"}`
          : n.from
            ? `/profile/${n.from.username}`
            : "#";
        const Icon =
          n.type === "like"
            ? FaHeart
            : n.type === "comment"
              ? FaComment
              : n.type === "moderation"
                ? FaShieldAlt
                : FaUser;
        return (
          <article className="p-4 border-b" key={n._id}>
            <div className="flex gap-3 items-start">
              <Icon
                className={`w-6 h-6 shrink-0 ${n.type === "like" ? "text-pink-500" : n.type === "comment" ? "text-blue-500" : "text-primary"}`}
              />
              <div className="flex-1 min-w-0">
                <Link className="flex items-center gap-3" to={target}>
                  {n.from && n.type !== "moderation" && (
                    <img
                      className="w-10 h-10 rounded-full object-cover"
                      src={n.from.profileImg || "/avatar-placeholder.png"}
                    />
                  )}
                  <div>
                    <strong>
                      {n.type === "moderation"
                        ? "PawSpace Admin"
                        : `@${n.from?.username || "Người dùng"}`}
                    </strong>
                    <span>
                      {" "}
                      {n.type === "moderation"
                        ? n.message
                        : n.type === "like"
                          ? "đã thích bài viết của bạn"
                          : n.type === "comment"
                            ? "đã bình luận bài viết của bạn"
                            : n.type === "followRequest"
                              ? "đã gửi yêu cầu theo dõi"
                              : n.type === "followAccepted"
                                ? "đã chấp nhận yêu cầu theo dõi"
                                : "đã theo dõi bạn"}
                    </span>
                    <div className="notice-time">
                      {relativeTime(n.createdAt, now)}
                    </div>
                  </div>
                </Link>
                {n.type === "followRequest" &&
                  (handled[n._id] ? (
                    <small>{handled[n._id]}</small>
                  ) : me?.followRequests?.includes(n.from?._id) ? (
                    <div className="flex gap-3 mt-3">
                      <button
                        className="solid-paw"
                        disabled={busy !== null}
                        onClick={() => respond(n, true)}
                      >
                        Chấp nhận
                      </button>
                      <button
                        className="outline-paw"
                        disabled={busy !== null}
                        onClick={() => respond(n, false)}
                      >
                        Từ chối
                      </button>
                    </div>
                  ) : (
                    <small>Yêu cầu đã được xử lý hoặc thu hồi</small>
                  ))}
              </div>
            </div>
          </article>
        );
      })}
    </main>
  );
}
