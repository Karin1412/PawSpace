import { apiFetch } from "../../utils/apiFetch.js";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import useFollow from "../../hooks/useFollow";

import RightPanelSkeleton from "../skeletons/RightPanelSkeleton";
import LoadingSpinner from "./LoadingSpinner";

const RightPanel = () => {
  const { data: suggestedUsers, isLoading } = useQuery({
    queryKey: ["suggestedUsers"],
    queryFn: async () => {
      try {
        const res = await apiFetch("/api/users/suggested");
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Something went wrong!");
        }
        return data;
      } catch (error) {
        throw new Error(error.message);
      }
    },
  });

  const { follow, isPending } = useFollow();

  if (suggestedUsers?.length === 0) return <div className="md:w-64 w-0"></div>;

  return (
    <div className="hidden lg:block my-4 mx-2">
      <div className="suggest-card sticky top-2">
        <p className="font-bold">Gợi ý kết nối</p>
        <div className="flex flex-col gap-4">
          {/* item */}
          {isLoading && (
            <>
              <RightPanelSkeleton />
              <RightPanelSkeleton />
              <RightPanelSkeleton />
              <RightPanelSkeleton />
            </>
          )}
          {!isLoading &&
            suggestedUsers?.map((user) => (
              <div className="suggest-person" key={user._id}>
                <Link
                  to={`/profile/${user.username}`}
                  className="flex gap-2 items-center min-w-0"
                >
                  <div className="avatar">
                    <div className="w-8 rounded-full">
                      <img src={user.profileImg || "/avatar-placeholder.png"} />
                    </div>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-semibold tracking-tight truncate">
                      {user.fullName}
                    </span>
                    <span className="text-sm text-slate-500">
                      @{user.username}
                    </span>
                  </div>
                </Link>
                <div>
                  <button
                    className="btn bg-white text-black hover:bg-white hover:opacity-90 rounded-full btn-sm"
                    disabled={isPending}
                    style={
                      user.requestPending
                        ? {
                            whiteSpace: "normal",
                            maxWidth: 86,
                            lineHeight: 1.2,
                          }
                        : undefined
                    }
                    title={
                      user.requestPending ? "Hủy yêu cầu theo dõi" : "Theo dõi"
                    }
                    aria-label={
                      user.requestPending ? "Hủy yêu cầu theo dõi" : "Theo dõi"
                    }
                    onClick={(e) => {
                      e.preventDefault();
                      follow(user._id);
                    }}
                  >
                    {isPending ? (
                      <LoadingSpinner size="sm" />
                    ) : user.requestPending ? (
                      "Đã gửi yêu cầu"
                    ) : (
                      "Theo dõi"
                    )}
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
export default RightPanel;
