# PawSpace 

PawSpace là mạng xã hội dành cho người yêu thú cưng, giúp người dùng chia sẻ khoảnh khắc, kết nối, trao đổi kinh nghiệm và tra cứu kiến thức chăm sóc thú cưng thông qua trợ lý Paw AI.

## Chức năng chính

- Đăng ký, đăng nhập và quản lý trang cá nhân.
- Đăng bài viết, thích, bình luận, lưu và báo cáo bài viết.
- Theo dõi, kết bạn và thiết lập quyền riêng tư.
- Nhắn tin, gửi emoji, sticker và thông báo realtime.
- Quản lý thú cưng, cộng đồng và lịch chăm sóc.
- Quản trị người dùng, bài viết và xử lý báo cáo.
- Trợ lý Paw AI hỗ trợ tra cứu kiến thức về chó và mèo.

## Công nghệ sử dụng

| Thành phần | Công nghệ |
| --- | --- |
| Frontend | ReactJS, Vite, Tailwind CSS |
| Backend | Node.js 26, ExpressJS |
| Database | MongoDB, Mongoose |
| Realtime | Socket.IO |
| Xác thực | JWT, bcrypt |


## Hướng dẫn chạy dự án


### 1. Backend

Mở terminal tại thư mục gốc của dự án:

```powershell
cd backend
npm install
```

Tạo file `.env` trong thư mục `backend` từ `.env.example` hoặc sử dụng file cấu hình đang hoạt động. Thiết lập các biến `MONGO_URI`, `JWT_SECRET`, `PORT=5000`, `NODE_ENV=development` và thông tin Cloudinary nếu sử dụng. 

```powershell
npm run dev
```

Backend: http://localhost:5000

### 2. Frontend

Mở terminal khác tại thư mục gốc:

```powershell
cd frontend
npm install
npm run dev
```

Website: http://localhost:3000


## Cấu trúc dự án

```text
PawSpace/
├── frontend/     # Giao diện React
├── backend/      # API, nghiệp vụ và database
└── README.md
```


