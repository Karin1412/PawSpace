import PageHeader from "../components/common/PageHeader";
import Groups from "./Groups";
import Admin from "./Admin";
import Post from "../components/common/Post";
import { apiFetch } from "../utils/apiFetch.js";
import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
export async function api(path, method = "GET", body) {
  const r = await apiFetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) {
    let msg;
    try {
      msg = (await r.json()).error;
    } catch {}
    throw Error(msg || `HTTP ${r.status}`);
  }
  return r.json();
}
export default function Hub() {
  const { section } = useParams();
  return section === "admin" ? (
    <Admin />
  ) : section === "groups" ? (
    <Groups />
  ) : (
    <Panel key={section} section={section} />
  );
}
function Panel({ section }) {
  const [value, setValue] = useState(""),
    [extra, setExtra] = useState(""),
    [pet, setPet] = useState(""),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState(false),
    [tab, setTab] = useState("users");
  const qc = useQueryClient();
  const path = "/api/v2/" + section;
  const query = useQuery({
    queryKey: ["hub", section, search],
    queryFn: () =>
      api(
        path + (section === "search" ? "?q=" + encodeURIComponent(search) : ""),
      ),
    retry: false,
  });
  const pets = useQuery({
    queryKey: ["myPets"],
    queryFn: () => api("/api/pets/myPets"),
    enabled: section === "reminders",
  });
  const data =
    section === "bookmarks" && Array.isArray(query.data)
      ? query.data.filter((x) => x.post)
      : query.data;
  const run = async (url, method, body) => {
    setBusy(true);
    try {
      await api(url, method, body);
      await qc.invalidateQueries({ queryKey: ["hub", section] });
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const titles = {
    search: "Khám phá",
    bookmarks: "Bài viết đã lưu",
    groups: "Cộng đồng",
    reminders: "Lịch chăm sóc",
    ai: "Trợ lý Paw AI",
    admin: "Quản trị",
  };
  return (
    <main className="hub">
      <PageHeader
        title={titles[section]}
        description={
          {
            search:
              "Tìm kiếm bài viết và kết nối với những người yêu thú cưng.",
            bookmarks: "Lưu giữ những bài viết yêu thích của bạn.",
            reminders:
              "Theo dõi lịch trình chăm sóc sức khỏe thú cưng của bạn.",
            ai: "Trợ lý thông minh đồng hành cùng bạn trong việc chăm sóc thú cưng.",
          }[section]
        }
      />
      {["search", "groups", "reminders", "ai"].includes(section) && (
        <form
          className="paw-card"
          onSubmit={async (e) => {
            e.preventDefault();
            if (section === "search") {
              setSearch(value.trim());
              return;
            }
            const body =
              section === "ai"
                ? { question: value }
                : section === "groups"
                  ? { name: value, description: extra }
                  : { title: value, due: extra, pet };
            if (await run(path, "POST", body)) {
              setValue("");
              setExtra("");
            }
          }}
        >
          <label>
            {section === "ai"
              ? "Câu hỏi về thú cưng"
              : section === "groups"
                ? "Tên cộng đồng"
                : section === "reminders"
                  ? "Tên lịch nhắc"
                  : "Tìm người dùng hoặc bài viết"}
          </label>
          <input
            required={section !== "search"}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (section === "search" && !e.target.value.trim()) setSearch("");
            }}
            maxLength={section === "ai" ? 1500 : 200}
          />
          {section === "groups" && (
            <textarea
              placeholder="Mô tả"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
          )}
          {section === "reminders" && (
            <>
              <select
                required
                value={pet}
                onChange={(e) => setPet(e.target.value)}
              >
                <option value="">Chọn thú cưng</option>
                {pets.data?.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                required
                type="datetime-local"
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
              />
            </>
          )}
          <button disabled={busy}>
            {busy
              ? "Đang xử lý…"
              : section === "ai"
                ? "Gửi câu hỏi"
                : section === "search"
                  ? "Tìm kiếm"
                  : "Tạo mới"}
          </button>
        </form>
      )}
      {query.isLoading && <p>Đang tải…</p>}
      {query.isError && <p>{query.error.message}</p>}
      {section === "search" && data && (
        <>
          <div className="search-tabs">
            <button
              onClick={() => setTab("users")}
              aria-pressed={tab === "users"}
            >
              Người dùng
            </button>
            <button
              onClick={() => setTab("posts")}
              aria-pressed={tab === "posts"}
            >
              Bài viết
            </button>
          </div>
          {tab === "users"
            ? data.users.map((u) => (
                <Link
                  className="paw-card search-person"
                  key={u._id}
                  to={"/profile/" + u.username}
                >
                  <img
                    src={u.profileImg || "/avatar-placeholder.png"}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "/avatar-placeholder.png";
                    }}
                  />
                  <div>
                    <strong>{u.fullName}</strong>
                    <p>@{u.username}</p>
                  </div>
                </Link>
              ))
            : data.posts.map((p) => <Post key={p._id} post={p} />)}
        </>
      )}
      {section === "bookmarks" && data?.length === 0 && (
        <div className="paw-card text-center">
          <h2>Chưa có bài viết đã lưu</h2>
          <Link to="/">Khám phá bài viết</Link>
        </div>
      )}
      {Array.isArray(data) &&
        data.map((item) => (
          <article className="paw-card" key={item._id}>
            {section === "ai" ? (
              <>
                <strong>{item.question}</strong>
                <p style={{ whiteSpace: "pre-wrap" }}>{item.answer}</p>
                <small>Nguồn: {item.sources?.join(", ") || "Không có"}</small>
              </>
            ) : section === "groups" ? (
              <>
                <h2>{item.name}</h2>
                <p>{item.description}</p>
                <small>{item.members.length} thành viên</small>
                <button
                  disabled={busy}
                  onClick={() => run(path + "/" + item._id + "/join", "POST")}
                >
                  Tham gia
                </button>
              </>
            ) : section === "reminders" ? (
              <>
                <strong>
                  {item.title} · {item.pet?.name}
                </strong>
                <p>{new Date(item.due).toLocaleString("vi-VN")}</p>
                <button
                  disabled={item.done || busy}
                  onClick={() => run(path + "/" + item._id, "PATCH")}
                >
                  {item.done ? "Đã xong" : "Hoàn thành"}
                </button>
              </>
            ) : (
              <>
                {item.post ? (
                  <Post post={item.post} />
                ) : (
                  <p>Bài viết không còn tồn tại</p>
                )}
                {/* <button
                  onClick={() =>
                    run(path + "/" + (item.post?._id || item.post), "DELETE")
                  }
                  disabled={!item.post}
                >
                  Bỏ lưu
                </button> */}
              </>
            )}
          </article>
        ))}
      {section === "admin" && data && (
        <>
          <div className="paw-card">
            {data.users} người dùng · {data.posts} bài viết
          </div>
          {data.reports.map((r) => (
            <article className="paw-card" key={r._id}>
              <p>{r.post?.text}</p>
              <p>{r.reason}</p>
              <button onClick={() => run(path + "/reports/" + r._id, "PATCH")}>
                Đánh dấu đã xem
              </button>
            </article>
          ))}
        </>
      )}
      {section === "ai" && (
        <small>Trợ lý thử nghiệm, không thay thế bác sĩ thú y.</small>
      )}
    </main>
  );
}
