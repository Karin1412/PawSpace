import PageHeader from "../components/common/PageHeader";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./Hub";
import CreatePost from "./home/CreatePost";
import Post from "../components/common/Post";
import toast from "react-hot-toast";
export default function Groups() {
  const [mine, M] = useState(false),
    [selected, S] = useState(null),
    [create, C] = useState(false),
    [name, N] = useState(""),
    [description, D] = useState(""),
    [q, Q] = useState(""),
    [busy, B] = useState(false);
  const qc = useQueryClient();
  const { data: me } = useQuery({ queryKey: ["authUser"] });
  const groups = useQuery({
    queryKey: ["hub", "groups"],
    queryFn: () => api("/api/v2/groups"),
  });
  const list = groups.data || [];
  const member = (g) => g.members.includes(me?._id);
  const group = list.find((g) => g._id === selected);
  const posts = useQuery({
    queryKey: ["hub", "groupPosts", selected],
    enabled: !!group && member(group),
    queryFn: () => api(`/api/v2/groups/${selected}/posts`),
  });
  async function run(path, body) {
    B(true);
    try {
      await api(path, "POST", body);
      await qc.invalidateQueries({ queryKey: ["hub", "groups"] });
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    } finally {
      B(false);
    }
  }
  return (
    <main className="hub">
      <PageHeader
        title={group?.name || "Cộng đồng"}
        description={group?.description || "Kết nối những người yêu thú cưng."}
      >
        {group && <small>{group.members.length} thành viên</small>}
      </PageHeader>
      {group && member(group) ? (
        <>
          <div className="paw-card group-toolbar">
            <button className="outline-paw" onClick={() => S(null)}>
              ← Quay lại
            </button>
            {group.owner !== me._id && (
              <button
                disabled={busy}
                onClick={async () => {
                  if (
                    confirm("Rời cộng đồng?") &&
                    (await run(`/api/v2/groups/${selected}/leave`))
                  )
                    S(null);
                }}
              >
                Rời cộng đồng
              </button>
            )}
          </div>
          <CreatePost communityId={selected} key={selected} />
          {posts.isError && <p>{posts.error.message}</p>}
          {posts.isLoading && <p>Đang tải…</p>}
          {posts.data?.length === 0 && <p>Chưa có bài viết trong cộng đồng.</p>}
          {posts.data
            ?.filter((p) => p.user)
            .map((p) => (
              <Post key={p._id} post={p} />
            ))}
        </>
      ) : (
        <>
          <div className="search-tabs">
            <button aria-pressed={!mine} onClick={() => M(false)}>
              Khám phá
            </button>
            <button aria-pressed={mine} onClick={() => M(true)}>
              Cộng đồng của tôi
            </button>
            <button onClick={() => C(!create)}>+ Tạo cộng đồng</button>
          </div>
          {create && (
            <form
              className="paw-card"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await run("/api/v2/groups", { name, description })) {
                  C(false);
                  N("");
                  D("");
                  M(true);
                }
              }}
            >
              <label>Tên cộng đồng</label>
              <input
                required
                maxLength={80}
                value={name}
                onChange={(e) => N(e.target.value)}
              />
              <textarea
                placeholder="Mô tả"
                value={description}
                onChange={(e) => D(e.target.value)}
              />
              <button disabled={busy}>Tạo mới</button>
            </form>
          )}
          <input
            className="admin-search"
            placeholder="Tìm cộng đồng…"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          {groups.isError && <p>{groups.error.message}</p>}
          {list
            .filter(
              (g) =>
                (!mine || member(g)) &&
                g.name.toLowerCase().includes(q.toLowerCase()),
            )
            .map((g) => (
              <article className="paw-card" key={g._id}>
                <h2>
                  <strong>{g.name}</strong>
                </h2>
                <p>{g.description}</p>
                <small>{g.members.length} thành viên</small>
                {member(g) ? (
                  <>
                    <small>✓ Đã tham gia</small>
                    <button onClick={() => S(g._id)}>Xem cộng đồng</button>
                  </>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => run(`/api/v2/groups/${g._id}/join`)}
                  >
                    Tham gia
                  </button>
                )}
              </article>
            ))}
        </>
      )}
    </main>
  );
}
