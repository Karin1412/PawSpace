import { apiFetch } from "../../utils/apiFetch.js";
import { FaRegComment } from "react-icons/fa";
import { FaRegHeart } from "react-icons/fa";
import { FaThumbtack } from "react-icons/fa";
import { FaTrash } from "react-icons/fa";
import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";

import LoadingSpinner from "./LoadingSpinner";
import { formatPostDate } from "../../utils/date";

const Post = ({ post, profileView = false }) => {
  const inputRef = useRef(null);
  const dialogRef = useRef(null);
  const listRef = useRef(null);
  const [comments, setComments] = useState(post.comments);
  useEffect(() => setComments(post.comments), [post.comments]);
  const [comment, setComment] = useState("");
  const { data: authUser } = useQuery({ queryKey: ["authUser"] });
  const queryClient = useQueryClient();
  const postOwner = post.user;
  const { data: saved = [] } = useQuery({
    queryKey: ["saved"],
    queryFn: async () => (await apiFetch("/api/v2/bookmarks")).json(),
  });
  const bookmarked = saved.some((x) => x.post?._id === post._id);
  const [likes, setLikes] = useState(post.likes);
  useEffect(() => setLikes(post.likes), [post.likes]);
  const isLiked = likes.includes(authUser._id);

  const isMyPost = authUser._id === post.user._id;

  const pin = useMutation({
    mutationFn: async () => {
      const res = await apiFetch("/api/posts/pin/" + post._id, {
        method: "PATCH",
        body: JSON.stringify({ pinned: !post.profilePinned }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Không cập nhật được bài ghim");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      toast.success(
        post.profilePinned ? "Đã bỏ ghim" : "Đã ghim lên trang cá nhân",
      );
    },
    onError: (e) => toast.error(e.message),
  });

  const formattedDate = formatPostDate(post.createdAt);

  const { mutate: deletePost, isPending: isDeleting } = useMutation({
    mutationFn: async () => {
      try {
        const res = await apiFetch(`/api/posts/${post._id}`, {
          method: "DELETE",
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Something went wrong");
        }
        return data;
      } catch (error) {
        throw new Error(error);
      }
    },
    onSuccess: () => {
      toast.success("Post deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["hub"] });
    },
  });

  const { mutate: likePost, isPending: isLiking } = useMutation({
    mutationFn: async () => {
      try {
        const res = await apiFetch(`/api/posts/like/${post._id}`, {
          method: "POST",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Something went wrong");
        }
        return data;
      } catch (error) {
        throw new Error(error);
      }
    },
    onMutate: () => {
      const previous = likes;
      setLikes(
        isLiked
          ? likes.filter((id) => id !== authUser._id)
          : [...likes, authUser._id],
      );
      return previous;
    },
    onSuccess: (updatedLikes) => {
      setLikes(updatedLikes);
    },
    onError: (error, variables, previous) => {
      if (previous) setLikes(previous);
      toast.error(error.message);
    },
    onSettled: () => {
      for (const key of ["posts", "hub", "postDetail", "saved"])
        queryClient.invalidateQueries({ queryKey: [key] });
    },
  });

  const { mutate: commentPost, isPending: isCommenting } = useMutation({
    mutationFn: async () => {
      try {
        const res = await apiFetch(`/api/posts/comment/${post._id}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text: comment }),
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Something went wrong");
        }
        return data;
      } catch (error) {
        throw new Error(error);
      }
    },
    onSuccess: (updated) => {
      setComments(updated.comments);
      toast.success("Đã gửi bình luận");
      setComment("");
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        if (listRef.current)
          listRef.current.scrollTop = listRef.current.scrollHeight;
      });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["hub"] });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleDeletePost = () => {
    deletePost();
  };

  const handlePostComment = (e) => {
    e.preventDefault();
    if (isCommenting || !comment.trim()) return;
    commentPost();
  };

  const handleLikePost = () => {
    if (isLiking) return;
    likePost();
  };

  return (
    <>
      <div className="feed-card post-card">
        <div className="post-avatar">
          <Link
            to={`/profile/${postOwner.username}`}
            className="w-8 h-8 rounded-full overflow-hidden"
          >
            <img src={postOwner.profileImg || "/avatar-placeholder.png"} />
          </Link>
        </div>
        <div className="post-body">
          {profileView && post.profilePinned && (
            <div
              className="profile-pinned-label"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                color: "#a94f28",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              <FaThumbtack /> Bài viết nổi bật
            </div>
          )}
          <div className="post-heading">
            <Link to={`/profile/${postOwner.username}`} className="font-bold">
              {postOwner.fullName}
            </Link>
            <span className="text-gray-700 flex gap-1 text-sm">
              <Link to={`/profile/${postOwner.username}`}>
                @{postOwner.username}
              </Link>
              <span>·</span>
              <span>{formattedDate}</span>
            </span>
            {isMyPost && (
              <span className="flex justify-end flex-1">
                {!isDeleting && (
                  <FaTrash
                    className="cursor-pointer hover:text-red-500"
                    onClick={handleDeletePost}
                  />
                )}

                {isDeleting && <LoadingSpinner size="sm" />}
              </span>
            )}
            <details
              className="post-options"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget))
                  e.currentTarget.open = false;
              }}
              onClick={(e) => {
                if (e.target.tagName === "BUTTON") e.currentTarget.open = false;
              }}
            >
              <summary aria-label="Tùy chọn bài viết">⚙</summary>
              <div className="option-list">
                {profileView && isMyPost && (
                  <button disabled={pin.isPending} onClick={() => pin.mutate()}>
                    {post.profilePinned
                      ? "Bỏ ghim bài viết"
                      : "Ghim lên trang cá nhân"}
                  </button>
                )}
                <button
                  onClick={async () => {
                    const r = await apiFetch("/api/v2/bookmarks/" + post._id, {
                      method: bookmarked ? "DELETE" : "POST",
                    });
                    queryClient.invalidateQueries({ queryKey: ["saved"] });
                    queryClient.invalidateQueries({ queryKey: ["hub"] });
                    toast[r.ok ? "success" : "error"](
                      r.ok ? "Đã cập nhật" : "Không thể lưu",
                    );
                  }}
                >
                  {bookmarked ? "Bỏ lưu" : "Lưu bài viết"}
                </button>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        post.text || post.img || "",
                      );
                      toast.success("Đã sao chép nội dung");
                    } catch {
                      toast.error("Không thể sao chép");
                    }
                  }}
                >
                  Sao chép
                </button>
                <button
                  onClick={async () => {
                    const reason = window.prompt("Lý do báo cáo");
                    if (!reason) return;
                    const r = await apiFetch("/api/v2/reports/" + post._id, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ reason }),
                    });
                    toast[r.ok ? "success" : "error"](
                      r.ok ? "Đã báo cáo" : "Không thể báo cáo",
                    );
                  }}
                >
                  Báo cáo
                </button>
              </div>
            </details>
          </div>
          <div className="flex flex-col gap-3 overflow-hidden">
            <span>{post.text}</span>
            {post.img && (
              <img
                src={post.img}
                className="post-photo"
                onClick={() =>
                  window.open(post.img, "_blank", "noopener,noreferrer")
                }
                alt=""
              />
            )}
          </div>
          <div className="flex justify-between mt-3">
            <div className="flex gap-4 items-center w-2/3 justify-between">
              <div
                className="flex gap-1 items-center cursor-pointer group"
                onClick={() => dialogRef.current.showModal()}
              >
                <FaRegComment className="w-4 h-4  text-slate-500 group-hover:text-sky-400" />
                <span className="text-sm text-slate-500 group-hover:text-sky-400">
                  {comments.length}
                </span>
              </div>
              {/* We're using Modal Component from DaisyUI */}
              <dialog
                onClick={(e) => {
                  if (e.target === e.currentTarget) e.currentTarget.close();
                }}
                ref={dialogRef}
                className="modal border-none outline-none"
              >
                <div className="modal-box comment-box">
                  <h3 className="font-bold text-lg mb-4">Bình luận</h3>
                  <div
                    ref={listRef}
                    className="flex flex-col gap-3 max-h-60 overflow-auto"
                  >
                    {comments.length === 0 && (
                      <p className="text-sm text-slate-500">
                        Chưa có bình luận. Hãy là người đầu tiên!
                      </p>
                    )}
                    {comments.map((comment) => (
                      <div key={comment._id} className="flex gap-2 items-start">
                        <div className="post-avatar">
                          <div className="w-8 rounded-full">
                            <img
                              src={
                                comment.user.profileImg ||
                                "/avatar-placeholder.png"
                              }
                            />
                          </div>
                        </div>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1">
                            <span className="font-bold">
                              {comment.user.fullName}
                            </span>
                            <span className="text-gray-700 text-sm">
                              @{comment.user.username}
                            </span>
                          </div>
                          <div className="text-sm">{comment.text}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <form
                    className="flex gap-2 items-center mt-4 border-t border-gray-600 pt-2"
                    onSubmit={handlePostComment}
                  >
                    <textarea
                      ref={inputRef}
                      onKeyDown={(e) => {
                        if (
                          e.key === "Enter" &&
                          !e.shiftKey &&
                          !e.nativeEvent.isComposing
                        ) {
                          e.preventDefault();
                          handlePostComment(e);
                        }
                      }}
                      className="textarea w-full p-1 rounded text-md resize-none border focus:outline-none  border-gray-800"
                      placeholder="Viết bình luận..."
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={isCommenting || !comment.trim()}
                      className="solid-paw"
                    >
                      {isCommenting ? <LoadingSpinner size="md" /> : "Gửi"}
                    </button>
                  </form>
                </div>
                <form method="dialog" className="modal-backdrop">
                  <button className="outline-none">Đóng</button>
                </form>
              </dialog>

              <div
                className="flex gap-1 items-center group cursor-pointer"
                onClick={handleLikePost}
              >
                {isLiking && <LoadingSpinner size="sm" />}
                {!isLiked && !isLiking && (
                  <FaRegHeart className="w-4 h-4 cursor-pointer text-slate-500 group-hover:text-pink-500" />
                )}
                {isLiked && !isLiking && (
                  <FaRegHeart className="w-4 h-4 cursor-pointer text-pink-500 " />
                )}

                <span
                  className={`text-sm  group-hover:text-pink-500 ${
                    isLiked ? "text-pink-500" : "text-slate-500"
                  }`}
                >
                  {likes.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
export default Post;
