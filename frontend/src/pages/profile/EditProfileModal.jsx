import { useState, useRef } from "react";
import useUpdateUserProfile from "../../hooks/useUpdateUserProfile";
export default function EditProfileModal({ authUser }) {
  const d = useRef(),
    [f, setF] = useState({}),
    [show, setShow] = useState(false);
  const { updateProfile, isUpdatingProfile } = useUpdateUserProfile();
  const field = (k, label, type = "text") => (
    <label>
      {label}
      <input
        type={type}
        value={f[k] || ""}
        onChange={(e) => setF((v) => ({ ...v, [k]: e.target.value }))}
      />
    </label>
  );
  const photo = (k, label) => (
    <label className="photo-upload">
      <img src={f[k] || "/avatar-placeholder.png"} />
      {label}
      <input
        type="file"
        accept="image/*"
        onChange={(e) => {
          const file = e.target.files[0];
          if (file) {
            const r = new FileReader();
            r.onload = () => setF((v) => ({ ...v, [k]: r.result }));
            r.readAsDataURL(file);
          }
        }}
      />
    </label>
  );
  return (
    <>
      <button
        className="outline-paw"
        onClick={() => {
          setF({ ...authUser });
          d.current.showModal();
        }}
      >
        ✎ Chỉnh sửa hồ sơ
      </button>
      <dialog
        ref={d}
        className="paw-dialog"
        onClick={(e) => {
          if (e.target === d.current) d.current.close();
        }}
      >
        <section>
          <header>
            <h2>Chỉnh sửa hồ sơ</h2>
            <button onClick={() => d.current.close()}>✕</button>
          </header>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await updateProfile(f);
                d.current.close();
              } catch {}
            }}
          >
            {photo("coverImg", "Thay ảnh bìa")}
            {photo("profileImg", "Thay ảnh đại diện")}
            {field("fullName", "Họ và tên")}
            <label>
              Tên người dùng
              <input readOnly value={f.username || ""} />
            </label>
            {field("email", "Email", "email")}
            <label>
              Giới thiệu
              <textarea
                value={f.bio || ""}
                onChange={(e) => setF({ ...f, bio: e.target.value })}
              />
            </label>
            {field("link", "Liên kết cá nhân")}
            <label>
              Quyền riêng tư
              <select
                value={f.isPrivate ? "private" : "public"}
                onChange={(e) =>
                  setF((v) => ({
                    ...v,
                    isPrivate: e.target.value === "private",
                  }))
                }
              >
                <option value="public">Công khai</option>
                <option value="private">Riêng tư</option>
              </select>
            </label>
            <details>
              <summary>Đổi mật khẩu (minh họa)</summary>
              {field(
                "currentPassword",
                "Mật khẩu hiện tại",
                show ? "text" : "password",
              )}
              {field("newPassword", "Mật khẩu mới", show ? "text" : "password")}
              <button type="button" onClick={() => setShow(!show)}>
                Ẩn / hiện mật khẩu
              </button>
            </details>
            <footer>
              <button type="button" onClick={() => d.current.close()}>
                Hủy
              </button>
              <button className="solid-paw" disabled={isUpdatingProfile}>
                Lưu thay đổi
              </button>
            </footer>
          </form>
        </section>
      </dialog>
    </>
  );
}
