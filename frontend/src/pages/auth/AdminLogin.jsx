import { FaEye, FaEyeSlash } from "react-icons/fa";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { apiFetch } from "../../utils/apiFetch";
export default function AdminLogin() {
  const qc = useQueryClient();
  const [username, U] = useState(""),
    [password, P] = useState(""),
    [error, E] = useState(""),
    [show, S] = useState(false);
  return (
    <main className="admin-login paw-card">
      <h1>Quản trị PawSpace</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const r = await apiFetch("/api/v2/admin/login", {
              method: "POST",
              body: JSON.stringify({ username, password }),
            });
            if (!r.ok) throw Error("Đăng nhập thất bại");
            await qc.invalidateQueries({ queryKey: ["authUser"] });
          } catch (e) {
            E(e.message);
          }
        }}
      >
        <label>
          Tên đăng nhập
          <input
            required
            value={username}
            onChange={(e) => U(e.target.value)}
          />
        </label>
        <label>
          Mật khẩu
          <div className="password-wrap">
            <input
              required
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => P(e.target.value)}
            />
            <button type="button" onClick={() => S(!show)}>
              {show ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>
        </label>
        {error && <p>{error}</p>}
        <button className="solid-paw">Đăng nhập</button>
      </form>
      <Link to="/login">Quay lại đăng nhập thành viên</Link>
    </main>
  );
}
