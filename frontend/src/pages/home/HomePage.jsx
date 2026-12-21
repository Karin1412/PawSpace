import PageHeader from "../../components/common/PageHeader";
import { useState } from "react";
import Posts from "../../components/common/Posts";
import CreatePost from "./CreatePost";
export default function HomePage() {
  const [feedType, setFeedType] = useState("forYou");
  return (
    <main className="feed-page">
      <PageHeader
        title="Hôm nay có gì đáng yêu?"
        description="Chia sẻ một khoảnh khắc cùng người bạn nhỏ của bạn."
      />
      <div className="feed-tabs flex" role="tablist">
        <button
          role="tab"
          aria-selected={feedType === "forYou"}
          onClick={() => setFeedType("forYou")}
        >
          Dành cho bạn
        </button>
        <button
          role="tab"
          aria-selected={feedType === "following"}
          onClick={() => setFeedType("following")}
        >
          Đang theo dõi
        </button>
      </div>
      <CreatePost />
      <Posts feedType={feedType} />
    </main>
  );
}
