# PawSpace 🐾

PawSpace là mạng xã hội dành cho người yêu thú cưng, hỗ trợ chia sẻ khoảnh khắc, kết nối cộng đồng và tra cứu kiến thức chăm sóc chó mèo thông qua trợ lý Paw AI.


## Chức năng chính

- Đăng ký, đăng nhập, quản lý trang cá nhân và quyền riêng tư.
- Đăng bài, thích, bình luận, lưu, báo cáo và ghim bài viết.
- Theo dõi, kết bạn, tìm kiếm người dùng và bài viết.
- Nhắn tin realtime, emoji, sticker, tin nhắn chờ, ghim, thu hồi, chặn và đặt biệt danh.
- Thông báo realtime, quản lý thú cưng, cộng đồng và lịch chăm sóc.
- Quản trị người dùng, bài viết và xử lý báo cáo.
- Paw AI: tư vấn kiến thức chăm sóc chó mèo, hiển thị nguồn tham khảo và lưu lịch sử hội thoại theo tài khoản.

## Công nghệ sử dụng

| Thành phần | Công nghệ |
| --- | --- |
| Frontend | ReactJS, Vite, Tailwind CSS, TanStack Query |
| Backend | Node.js 26, ExpressJS |
| Database | MongoDB, Mongoose |
| Realtime | Socket.IO |
| Xác thực | JWT, bcryptjs |
| Lưu trữ ảnh | Cloudinary |
| AI Service | Python, FastAPI, Scikit-learn |
| Mô hình AI | TF-IDF, Logistic Regression |

Paw AI 3.7 phân loại ý định câu hỏi bằng TF-IDF và Logistic Regression, sau đó tìm câu trả lời phù hợp từ kho kiến thức. Không cần API LLM trả phí, Dialogflow hay Ollama. Thông tin chỉ mang tính tham khảo, không thay thế bác sĩ thú y.

## Cấu trúc dự án

```text
PawSpace/
├── frontend/     # Giao diện React
├── backend/      # REST API, Socket.IO và kết nối MongoDB
├── ai_service/   # FastAPI, mô hình AI và kho kiến thức
├── .gitignore
└── README.md
```

## Hướng dẫn cài đặt và chạy

### Yêu cầu

- Node.js 26 và npm
- Python 3.14 (phiên bản khuyến nghị cho môi trường Windows)
- MongoDB local hoặc MongoDB Atlas

Các lệnh bên dưới sử dụng PowerShell trên Windows. Mở ba terminal riêng tại thư mục gốc dự án.

### 1. Backend

```powershell
cd backend
npm install
```

Tạo file cấu hình `.env` từ `.env.example` nếu chưa có:

```powershell
Copy-Item .env.example .env
```

Điền thông tin phù hợp vào `backend/.env`:

```env
PORT=5000
MONGO_URI=
JWT_SECRET=
NODE_ENV=development
AI_SERVICE_URL=http://127.0.0.1:8000
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Sử dụng URI MongoDB, JWT secret và thông tin Cloudinary của bạn. Nếu đã có file `.env` đang hoạt động, giữ nguyên và kiểm tra biến `AI_SERVICE_URL`.

```powershell
npm run dev
```

Backend: http://localhost:5000

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Website: http://localhost:3000

### 3. AI Service

```powershell
cd ai_service
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Khởi động AI Service:

```powershell
.\.venv\Scripts\python.exe -m uvicorn intent_app:app --host 127.0.0.1 --port 8000
```

- AI Service: http://127.0.0.1:8000
- Kiểm tra trạng thái: http://127.0.0.1:8000/health
- Tài liệu API: http://127.0.0.1:8000/docs

Chỉ cần cài thư viện và tạo `.venv` lần đầu. Những lần sau, chạy trực tiếp lệnh khởi động trong từng thư mục.

## Tài khoản quản trị

Thiết lập `ADMIN_USERNAME` và `ADMIN_PASSWORD` (12–72 ký tự) trong `backend/.env`. Sau đó chạy tại thư mục backend:

```powershell
npm run admin:create
```


*PawSpace – Nơi kết nối những người yêu thú cưng.*
