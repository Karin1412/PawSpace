import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "./Hub";
import Post from "../components/common/Post";
import { FaRegFileAlt } from "react-icons/fa";
export default function PostDetail() {
  const { id } = useParams();
  const valid = /^[a-f0-9]{24}$/i.test(id);
  const q = useQuery({
    queryKey: ["postDetail", id],
    queryFn: () => api("/api/posts/detail/" + id),
    enabled: valid,
    retry: false,
  });
  return (
    <main className="hub">
      <Link to="/">← Bảng tin</Link>
      {valid && q.isLoading ? (
        <p>Đang tải…</p>
      ) : !valid || q.isError || !q.data ? (
        <section className="paw-card text-center p-8">
          <FaRegFileAlt className="mx-auto text-5xl text-primary mb-4" />
          <h2 className="font-bold text-xl">Bài viết không khả dụng</h2>
          <p>Bài viết có thể đã bị xóa, bị ẩn hoặc bạn không có quyền xem.</p>
          <Link className="solid-paw inline-block mt-4" to="/">
            Quay về trang chủ
          </Link>
        </section>
      ) : (
        <Post post={q.data} />
      )}
    </main>
  );
}
