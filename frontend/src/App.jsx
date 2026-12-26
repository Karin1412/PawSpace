import { useEffect } from "react";
import { io } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./utils/apiFetch.js";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import PostDetail from "./pages/PostDetail";
import Admin from "./pages/Admin";
import AdminLogin from "./pages/auth/AdminLogin";
import Hub from "./pages/Hub";
import HomePage from "./pages/home/HomePage";
import LoginPage from "./pages/auth/login/LoginPage";
import SignUpPage from "./pages/auth/signup/SignUpPage";
import NotificationPage from "./pages/notification/NotificationPage";
import ProfilePage from "./pages/profile/ProfilePage";
import Sidebar from "./components/common/SideBar";
import RightPanel from "./components/common/RightPanel";
import Toaster from "react-hot-toast";
import { useQuery } from "@tanstack/react-query";
import LoadingSpinner from "./components/common/LoadingSpinner";
import PetManagementPage from "./pages/pet/PetManagementPage";
import ChatPage from "./pages/chat/ChatPage"; // Thêm ChatPage vào import
import PetCarePage from "./pages/docs/PetCarePage";

function App() {
  const location = useLocation();
  const { data: authUser, isLoading } = useQuery({
    // we use queryKey to give a unique name to our query and refer to it later
    queryKey: ["authUser"],
    queryFn: async () => {
      try {
        const res = await apiFetch("/api/auth/me");
        const data = await res.json();
        if (res.status === 401) return null;

        if (!res.ok) {
          throw new Error(data?.error || "Something went wrong");
        }

        if (!data || data.error) return null;

        return data;
      } catch (error) {
        throw new Error(error);
      }
    },
    retry: false,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const qc = useQueryClient();
  useEffect(() => {
    if (!authUser?._id || authUser.role === "admin") return;
    const s = io();
    const refresh = () => {
      for (const key of [
        "chatUsers",
        "chat",
        "noticeCount",
        "userProfile",
        "authUser",
      ])
        qc.invalidateQueries({ queryKey: [key] });
    };
    for (const event of [
      "message:new",
      "message:read",
      "message:changed",
      "notification:new",
    ])
      s.on(event, refresh);
    s.on("follow:changed", () => {
      refresh();
      qc.invalidateQueries({ queryKey: ["suggestedUsers"] });
    });
    s.on("notification:read", () =>
      qc.invalidateQueries({ queryKey: ["noticeCount"] }),
    );
    s.on("post:changed", () => {
      for (const key of ["posts", "hub", "postDetail", "saved"])
        qc.invalidateQueries({ queryKey: [key] });
    });
    s.on("connect", refresh);
    s.on("account:locked", () => {
      qc.setQueryData(["authUser"], null);
      qc.invalidateQueries({ queryKey: ["authUser"] });
    });
    return () => s.disconnect();
  }, [authUser?._id, authUser?.role, qc]);
  if (isLoading) {
    return (
      <div className="h-screen flex justify-center items-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (authUser?.role === "admin")
    return (
      <div className="admin-shell">
        <Routes>
          <Route path="/hub/admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/hub/admin" replace />} />
        </Routes>
        <Toaster />
      </div>
    );
  return (
    <div
      className={authUser ? "app-shell flex max-w-7xl mx-auto" : "guest-shell"}
    >
      {/* Common component, bc it's not wrapped with Routes */}
      {authUser && <Sidebar />}
      <Routes>
        <Route
          path="/"
          element={authUser ? <HomePage /> : <Navigate to="/login" />}
        />
        <Route
          path="/admin/login"
          element={!authUser ? <AdminLogin /> : <Navigate to="/" />}
        />
        <Route
          path="/login"
          element={!authUser ? <LoginPage /> : <Navigate to="/" />}
        />
        <Route
          path="/signup"
          element={!authUser ? <SignUpPage /> : <Navigate to="/" />}
        />
        <Route
          path="/posts/:id"
          element={authUser ? <PostDetail /> : <Navigate to="/login" />}
        />
        <Route
          path="/notifications"
          element={authUser ? <NotificationPage /> : <Navigate to="/login" />}
        />
        <Route
          path="/profile/:username"
          element={authUser ? <ProfilePage /> : <Navigate to="/login" />}
        />
        <Route
          path="/pet-management"
          element={authUser ? <PetManagementPage /> : <Navigate to="/login" />}
        />
        <Route path="/pets" element={<Navigate to="/pet-management" />} />
        <Route
          path="/hub/:section"
          element={authUser ? <Hub /> : <Navigate to="/login" />}
        />
        <Route
          path="/chat"
          element={authUser ? <ChatPage /> : <Navigate to="/login" />}
        />
        <Route
          path="/pet-care"
          element={authUser ? <PetCarePage /> : <Navigate to="/login" />}
        />{" "}
        {/* Thêm route PetCarePage */}
      </Routes>
      {authUser && location.pathname !== "/chat" && (
        <aside className="desktop-panel">
          <RightPanel />
        </aside>
      )}
      <Toaster />
    </div>
  );
}

export default App;
