import PageHeader from "../components/common/PageHeader";
import { io } from "socket.io-client";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, Link } from "react-router-dom";
import { apiFetch } from "../utils/apiFetch";
import toast from "react-hot-toast";
export default function Admin() {
  const { data: me } = useQuery({ queryKey: ["authUser"] });
  const qc = useQueryClient();
  const [status, setStatus] = useState("all"),
    [page, setPage] = useState(0);
  const [tab, setTab] = useState("users"),
    [q, setQ] = useState("");
  const { data } = useQuery({
    queryKey: ["admin"],
    enabled: me?.role === "admin",
    queryFn: async () => (await apiFetch("/api/v2/admin")).json(),
  });
  useEffect(() => {
    const s = io();
    const refresh = () => qc.invalidateQueries({ queryKey: ["admin"] });
    s.on("report:update", refresh);
    s.on("connect", refresh);
    return () => s.disconnect();
  }, [qc]);
  if (me?.role !== "admin") return <Navigate to="/" replace />;
  if (!Array.isArray(data?.users)) return <main>Đang tải…</main>;
  const act = async (kind, id, body = {}, method = "PATCH") => {
    if (!confirm("Xác nhận thao tác quản trị?")) return;
    const r = await apiFetch(`/api/v2/admin/${kind}/${id}`, {
      method,
      body: JSON.stringify(body),
    });
    if (r.ok) {
      qc.invalidateQueries();
      toast.success("Đã cập nhật dữ liệu");
    } else
      toast.error("Không thể xử lý báo cáo hoặc thao tác đã được thực hiện");
  };
  const match = (x) =>
    JSON.stringify(x).toLowerCase().includes(q.toLowerCase());
  return (
    <main className="hub">
      <PageHeader
        title="Trung tâm quản trị"
        description="Quản lý cộng đồng PawSpace"
        actions={
          <button
            className="outline-paw"
            onClick={async () => {
              await apiFetch("/api/auth/logout", { method: "POST" });
              qc.clear();
              location.assign("/admin/login");
            }}
          >
            Đăng xuất
          </button>
        }
      />
      <div className="admin-stats">
        {[
          ["Người dùng", data.users.length],
          ["Bài viết", data.posts.length],
          [
            "Chờ xử lý",
            data.reports.filter((r) => !r.status || r.status === "pending")
              .length,
          ],
          ["Đã khóa", data.users.filter((u) => u.locked).length],
        ].map(([n, v]) => (
          <div className="paw-card" key={n}>
            <small>{n}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="search-tabs">
        {[
          ["users", "Người dùng"],
          ["posts", "Bài viết"],
          ["reports", "Báo cáo"],
        ].map(([k, n]) => (
          <button
            key={k}
            aria-pressed={tab === k}
            onClick={() => {
              setTab(k);
              setQ("");
              setPage(0);
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <input
        className="admin-search"
        placeholder="Tìm kiếm…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setPage(0);
        }}
      />
      {tab === "users" ? (
        <>
          <select
            className="admin-search"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Hoạt động</option>
            <option value="locked">Đã khóa</option>
          </select>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  {[
                    "STT",
                    "Người dùng",
                    "Email",
                    "Ngày tham gia",
                    "Bài viết",
                    "Trạng thái",
                    "Thao tác",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.users
                  .filter(match)
                  .filter(
                    (u) =>
                      status === "all" ||
                      (status === "locked" ? u.locked : !u.locked),
                  )
                  .slice(page * 10, page * 10 + 10)
                  .map((u, i) => (
                    <tr key={u._id}>
                      <td>{page * 10 + i + 1}</td>
                      <td>
                        <div className="search-person">
                          <img
                            src={u.profileImg || "/avatar-placeholder.png"}
                          />
                          <div>
                            <strong>{u.fullName}</strong>
                            <small>@{u.username}</small>
                          </div>
                        </div>
                      </td>
                      <td>{u.email || "—"}</td>
                      <td>
                        {new Date(u.createdAt).toLocaleDateString("vi-VN")}
                      </td>
                      <td>
                        {data.posts.filter((p) => p.user._id === u._id).length}
                      </td>
                      <td>
                        <span
                          className={u.locked ? "admin-locked" : "admin-active"}
                        >
                          {u.locked ? "Đã khóa" : "Hoạt động"}
                        </span>
                      </td>
                      <td>
                        <button
                          className="outline-paw"
                          onClick={() => act("users", u._id)}
                        >
                          {u.locked ? "Mở khóa" : "Khóa"}
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="admin-actions">
            <button disabled={!page} onClick={() => setPage((p) => p - 1)}>
              Trước
            </button>
            <span>Trang {page + 1}</span>
            <button
              disabled={
                (page + 1) * 10 >=
                data.users
                  .filter(match)
                  .filter(
                    (u) =>
                      status === "all" ||
                      (status === "locked" ? u.locked : !u.locked),
                  ).length
              }
              onClick={() => setPage((p) => p + 1)}
            >
              Sau
            </button>
          </div>
        </>
      ) : (
        data[tab].filter(match).map((x) => (
          <article className="paw-card" key={x._id}>
            {tab === "posts" ? (
              <>
                <strong>{x.user.fullName}</strong>
                <p>{x.text}</p>
                {x.img && <img className="admin-photo" src={x.img} />}
                <div className="admin-actions">
                  <button onClick={() => act(tab, x._id)}>
                    {x.hidden ? "Khôi phục" : "Ẩn bài"}
                  </button>
                  <button onClick={() => act(tab, x._id, {}, "DELETE")}>
                    Xóa bài
                  </button>
                </div>
              </>
            ) : (
              <>
                <strong>Bài viết bị báo cáo</strong>
                <p>{x.post?.user?.fullName || "Tác giả không còn tồn tại"}</p>
                <p>{x.post?.text || "Bài viết không còn tồn tại"}</p>
                {x.post?.img && (
                  <img className="admin-photo" src={x.post.img} />
                )}
                <p>Lý do: {x.reason}</p>
                <small>{new Date(x.createdAt).toLocaleString("vi-VN")}</small>
                <small>{x.status || "Chờ xử lý"}</small>
                <div className="admin-actions">
                  <button
                    onClick={() => act(tab, x._id, { status: "Đã duyệt" })}
                  >
                    Duyệt
                  </button>
                  <button
                    onClick={() => act(tab, x._id, { status: "Từ chối" })}
                  >
                    Từ chối
                  </button>
                </div>
              </>
            )}
          </article>
        ))
      )}
    </main>
  );
}
