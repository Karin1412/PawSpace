# Paw AI – Intent v1

Bản bổ sung cho PawSpace_AI_v1/ai_service. Không dùng Dialogflow, API LLM, Qwen,
Ollama hay tài khoản cloud. Không thay thế các tệp RAG cũ. Sử dụng các thư viện
FastAPI, scikit-learn và kho kiến thức đã có. Không cần tải mô hình.

## Cài vào source hiện tại (Windows PowerShell)

1. Dừng AI Service cũ bằng Ctrl+C.
2. Giải nén ZIP, chép nội dung thư mục ai_service trong ZIP vào thư mục
   PawSpace_AI_v1/ai_service trên máy. Giữ nguyên thư mục .venv, data, rag,
   tệp .env, main.py và các tệp cũ.
3. Mở Terminal VS Code tại thư mục ai_service. Kiểm tra thư mục bằng `dir`:
   phải có intent_app.py, intent_engine.py, data/knowledge.json, rag và .venv.
4. Kiểm tra tự động:
   ```powershell
   .\.venv\Scripts\python.exe -m unittest discover -s intent_tests -v
   ```
5. Chạy:
   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn intent_app:app --host 127.0.0.1 --port 8000
   ```
6. Mở http://127.0.0.1:8000/ để thử giao diện, hoặc /docs để thử API.

Nếu cổng 8000 đang dùng, hãy dừng tiến trình AI cũ trước khi chạy. Không cần
activate .venv. Nếu lỗi không thấy python.exe, kiểm tra vị trí .venv hiện có.
Nếu thiếu data/knowledge.json hoặc rag, cần chép vào đúng source AI v1 đã chạy
trước đây, không phải source frontend/backend.

## Thiết kế

Tiền xử lý tiếng Việt có dấu/không dấu → TF-IDF ký tự và từ →
Logistic Regression → xác định intent → chọn các đoạn kiến thức được gắn
sẵn với intent → trả lời trích xuất và nguồn. Nếu điểm mô hình, độ tương đồng,
hoặc khoảng cách giữa hai lớp thấp thì fallback. Câu hỏi sức khỏe có bộ lọc
từ khóa riêng, không chẩn đoán/kê thuốc. Bộ lọc này không thay thế đánh giá
thú y và không phát hiện được mọi cách diễn đạt.

18 lớp gồm cả welcome, thanks và fallback, 217 câu huấn luyện.
Không phải LLM sinh văn bản, không phải RAG sinh câu trả lời, không phải
Dialogflow. Phạm vi chỉ là kiến thức phổ thông về chó/mèo. Không nhớ ngữ cảnh
giữa các lượt. Điểm mô hình không phải xác suất câu trả lời đúng.

- intent_data/intents.json: intent, cụm từ huấn luyện, ID tài liệu.
- intent_data/evaluation.json: 54 câu đánh giá nội bộ, không trùng câu huấn luyện sau chuẩn hóa.
- intent_engine.py: classifier, câu trả lời và fallback.
- intent_app.py: FastAPI, GET /health, POST /ask.
- intent_ui/index.html: giao diện kiểm thử độc lập.
- intent_tests: 7 bài kiểm thử.
- intent_eval_results.json: kết quả lần chạy trên môi trường phát triển.

Đánh giá lại:
```powershell
.\.venv\Scripts\python.exe evaluate_intents.py
```
Lần chạy ban đầu: accuracy 81.48%, macro F1 84.31%; 13/54 dự đoán fallback
(3 đúng fallback, 10 câu bị bỏ qua); 0 dự đoán sai trong 41 câu không fallback.
Đây là tập nhỏ do người phát triển soạn, không phải kết quả đánh giá độc lập
hoặc bằng chứng về độ chính xác y khoa. Thời gian xử lý tùy máy.

## Kết nối PawSpace 3.4

Backend gốc gọi POST /ask với JSON {"question":"..."} và nhận answer, sources.
Giữ AI_SERVICE_URL=http://127.0.0.1:8000 trong backend/.env (hoặc để mặc định).
Chạy AI service cùng backend và frontend ở các terminal khác nhau. Trang
Paw AI cũ sẽ nhận được answer/sources qua backend nếu chưa thay đổi hợp đồng
API. Phiên bản này chưa sửa giao diện React, chưa lưu thêm intent/confidence
vào MongoDB và chưa kiểm thử toàn bộ MERN với database của bạn.

Muốn sử dụng lại RAG cũ, dừng intent_app rồi chạy lệnh khởi động main.py cũ.
