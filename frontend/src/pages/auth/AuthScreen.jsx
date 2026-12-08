import { apiFetch } from "../../utils/apiFetch.js";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FaPaw, FaEye, FaEyeSlash } from "react-icons/fa";
import { readResponse } from "../../utils/apiResponse";
export default function AuthScreen({ signup = false }) {
  const [fields, setFields] = useState({
    username: "",
    password: "",
    email: "",
    fullName: "",
  });
  const [show, setShow] = useState(false);
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (role) => {
      let res;
      try {
        res = await apiFetch("/api/auth/" + (signup ? "signup" : "login"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            role
              ? { username: role }
              : signup
                ? fields
                : { username: fields.username, password: fields.password },
          ),
        });
      } catch {
        throw new Error("Không thể kết nối máy chủ. Hãy kiểm tra backend.");
      }
      return readResponse(res);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["authUser"] }),
  });
  const field = (name, label, type = "text", auto = "off") => (
    <label className="auth-field">
      {label}
      <input
        required
        name={name}
        type={type}
        autoComplete={auto}
        value={fields[name]}
        onChange={(e) => setFields({ ...fields, [name]: e.target.value })}
        placeholder={label}
      />
    </label>
  );
  return (
    <main className="auth-layout">
      <section className="auth-story">
        <div className="auth-brand">
          <FaPaw /> PawSpace<span> / CỘNG ĐỒNG THÚ CƯNG</span>
        </div>
        <div>
          <span className="auth-kicker">
            MỘT GÓC NHỎ CHO NHỮNG ĐIỀU ĐÁNG YÊU
          </span>
          <h1>
            Thêm một dấu chân.
            <br />
            Thêm nhiều niềm vui.
          </h1>
          <p>
            Kết nối với những người yêu thú cưng, lưu giữ khoảnh khắc và chăm
            sóc người bạn nhỏ mỗi ngày.
          </p>
        </div>
        <img src="/paw-friends.svg" alt="Minh họa chó và mèo bên nhau" />
        <small>CHIA SẺ · KẾT NỐI · CHĂM SÓC</small>
      </section>
      <section className="auth-main">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand">
            <FaPaw /> PawSpace
          </div>
          <span className="auth-kicker">
            {signup ? "THAM GIA CỘNG ĐỒNG" : "CHÀO MỪNG TRỞ LẠI"}
          </span>
          <h2>{signup ? "Tạo tài khoản" : "Rất vui được gặp bạn!"}</h2>
          <p>
            {signup
              ? "Bắt đầu hành trình cùng người bạn nhỏ."
              : "Đăng nhập để kết nối cùng cộng đồng."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
          >
            {signup && field("fullName", "Họ và tên", "text", "name")}
            {signup && field("email", "Email", "email", "email")}
            {field("username", "Tên đăng nhập", "text", "username")}
            <label className="auth-field">
              Mật khẩu
              <div className="password-wrap">
                <input
                  required
                  minLength={signup ? 6 : undefined}
                  type={show ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"}
                  value={fields.password}
                  onChange={(e) =>
                    setFields({ ...fields, password: e.target.value })
                  }
                  placeholder="Nhập mật khẩu"
                />
                <button
                  type="button"
                  aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </label>
            {mutation.isError && (
              <div role="alert" className="auth-error">
                {mutation.error.message}
              </div>
            )}
            <button className="auth-submit" disabled={mutation.isPending}>
              {mutation.isPending
                ? "Đang xử lý…"
                : signup
                  ? "Tạo tài khoản"
                  : "Đăng nhập"}{" "}
              <span>→</span>
            </button>
          </form>
          <p className="auth-switch">
            {signup ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
            <Link to={signup ? "/login" : "/signup"}>
              {signup ? "Đăng nhập" : "Đăng ký ngay"}
            </Link>
          </p>
        </div>
        <footer>PawSpace · Nơi tình yêu thú cưng được sẻ chia.</footer>
      </section>
    </main>
  );
}
