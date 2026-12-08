import { apiFetch } from "../../utils/apiFetch.js";
import { NavLink } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FaPaw,
  FaHome,
  FaSearch,
  FaBookmark,
  FaUsers,
  FaRobot,
  FaBell,
  FaCalendar,
  FaUser,
  FaComment,
  FaBook,
  FaSignOutAlt,
  FaShieldAlt,
} from "react-icons/fa";
import toast from "react-hot-toast";
export default function Sidebar() {
  const { data: user } = useQuery({ queryKey: ["authUser"] });
  const qc = useQueryClient();
  const { data: counts } = useQuery({
    queryKey: ["noticeCount"],
    queryFn: async () => (await apiFetch("/api/notifications/count")).json(),
  });
  const { data: chats = [] } = useQuery({
    queryKey: ["chatUsers"],
    queryFn: async () => (await apiFetch("/api/messages/recent")).json(),
  });
  const links = [
    ["/", FaHome, "Bảng tin"],
    ["/hub/search", FaSearch, "Khám phá"],
    ["/chat", FaComment, "Tin nhắn"],
    ["/notifications", FaBell, "Thông báo"],
    ["/pet-management", FaPaw, "Thú cưng"],
    ["/hub/reminders", FaCalendar, "Lịch chăm sóc"],
    ["/hub/groups", FaUsers, "Cộng đồng"],
    ["/hub/bookmarks", FaBookmark, "Đã lưu"],
    ["/pet-care", FaBook, "Kiến thức"],
    ["/hub/ai", FaRobot, "Paw AI"],
    ["/profile/" + user?.username, FaUser, "Trang cá nhân"],
  ];
  if (user?.role === "admin")
    links.push(["/hub/admin", FaShieldAlt, "Quản trị"]);
  return (
    <nav className="paw-nav">
      <NavLink to="/" className="brand">
        <FaPaw />
        <span>PawSpace</span>
      </NavLink>
      <small className="demo-label">CỘNG ĐỒNG THÚ CƯNG</small>
      {links.map(([url, Icon, label]) => (
        <NavLink end={url === "/"} key={url} to={url} title={label}>
          <Icon />
          <span>{label}</span>
          {url === "/chat" &&
            Array.isArray(chats) &&
            chats.reduce((n, c) => n + (c.connected ? c.unread : 0), 0) > 0 && (
              <b className="unread-pill">
                {chats.reduce((n, c) => n + (c.connected ? c.unread : 0), 0)}
              </b>
            )}
          {url === "/notifications" && counts?.count > 0 && (
            <b className="unread-pill">{counts.count}</b>
          )}
        </NavLink>
      ))}
      <button
        title="Đăng xuất"
        onClick={async () => {
          try {
            const r = await apiFetch("/api/auth/logout", { method: "POST" });
            if (!r.ok) throw Error();
            qc.clear();
            location.assign("/login");
          } catch {
            toast.error("Không thể đăng xuất");
          }
        }}
      >
        <FaSignOutAlt />
        <span>Đăng xuất</span>
      </button>
    </nav>
  );
}
