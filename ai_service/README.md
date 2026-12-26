# Paw AI 3.7 — Nâng cấp kho kiến thức cho PawSpace 3.6

Chỉ cập nhật AI Service. Không sửa frontend, backend, MongoDB, không tạo collection Admin. Không sử dụng Dialogflow, LLM API, Ollama hay mô hình embedding. Endpoint /ask và /health tương thích với 3.6.

## Cập nhật trên máy Windows (đã chạy 3.6 thành công)

1. Dừng terminal chạy Python AI Service bằng Ctrl+C. Frontend và backend có thể giữ nguyên.
2. Backup các file AI hiện tại (ví dụ commit source hoặc lưu một bản copy không gồm .venv).
3. Giải nén ZIP. Mở thư mục ai_service trong ZIP, chép các file và thư mục bên trong vào ai_service mà PawSpace đang dùng, chọn Replace khi Windows hỏi. Không xóa hoặc di chuyển .venv đang hoạt động. ZIP không chứa .env hay .venv.
4. Mở terminal tại ai_service đã cập nhật và chạy:
   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn intent_app:app --host 127.0.0.1 --port 8000
   ```
5. Kiểm tra http://127.0.0.1:8000/health: version 3.7.0, intents 43, training_phrases 1550. Vào Paw AI trên PawSpace (không cần đăng ký tài khoản mới). Nếu khởi động sai cổng hoặc chạy nhầm thư mục, kiểm tra tên source và dừng tiến trình AI cũ.
6. Test: “Cho mình vài mẹo chăm chó các kiểu”, “cho minh vai meo cham cho”, “Chó hay cắn đồ”, “Chó con đi vệ sinh sai chỗ”, “Mèo cào sofa”, “Chó sủa nhiều”.

Nếu cài tại thư mục mới chưa có môi trường:
```powershell
cd ai_service
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn intent_app:app --host 127.0.0.1 --port 8000
```
Không chạy main.py của phiên bản RAG cũ; entrypoint là intent_app:app. Không cần chạy expand_knowledge.py khi sử dụng.

## Dữ liệu và cách huấn luyện

- 43 nhãn (bao gồm chào hỏi, cảm ơn, fallback), 47 tài liệu kiến thức, 1550 mẫu câu sau loại trùng.
- 532 mẫu gốc/biên soạn, 1018 mẫu tăng cường bằng mẫu câu lịch sự/cách diễn đạt (dữ liệu tổng hợp, không phải 1550 câu độc lập từ người dùng).
- data/knowledge.json: nội dung tiếng Việt được tóm lược, URL nguồn. Các nguồn mới gồm ASPCA, Blue Cross, Cats Protection, Dogs Trust, AVMA, CDC. Không dùng làm tài liệu chẩn đoán hoặc điều trị.
- intent_data/intents.json: nhãn, mẫu câu và ID tài liệu.
- intent_data/seed_phrases.json: mẫu gốc trước tăng cường; baseline_data/: snapshot 3.6.
- expand_knowledge.py: tạo lại bộ dữ liệu từ baseline_data; sẽ ghi đè dữ liệu mẫu nên chỉ chạy nếu muốn tái tạo corpus phát hành.
- TF-IDF ký tự và từ, Logistic Regression, bỏ dấu và lọc loài, ngưỡng từ chối câu hỏi thiếu độ tin cậy. Huấn luyện local khi khởi động FastAPI, không tải LLM. Không nhớ ngữ cảnh đa lượt.

## Kết quả đánh giá (nội bộ, không phải tập test độc lập)

Chạy tại ai_service:
```powershell
.\.venv\Scripts\python.exe evaluate_intents.py
.\.venv\Scripts\python.exe -m unittest discover -s intent_tests -v
```

Kết quả tại môi trường Python 3.12:
- 104 câu phát triển, gồm 54 câu cũ và 50 câu mới; không trùng chính xác sau chuẩn hóa với dữ liệu train.
- Accuracy 88.46%, macro Precision 95.07%, macro Recall 87.60%, macro F1 89.19%; 14 fallback (3 fallback đúng), 1 dự đoán sai không fallback. Tỷ lệ dự đoán đúng trên 54 câu cũ là 92.59% (bản 3.6: 81.48%). Tập đánh giá được soạn nội bộ và sử dụng điều chỉnh ngưỡng, không dùng để khẳng định độ chính xác thực tế.
- 9/9 unit tests, gọi HTTP thật từ gateway Node 3.6 sang FastAPI 3.7 đạt với DB mô phỏng.
- intent_eval_results.json chứa kết quả từng câu, báo cáo phân loại và ma trận; intent_confusion_matrix.csv mở được bằng Excel.
- Chưa thử Python 3.14/Windows trên laptop người dùng. Mô hình vẫn có thể trả lời thiếu, nhầm chủ đề hoặc không hiểu cách diễn đạt mới; bộ lọc tình huống sức khỏe không đảm bảo bao phủ mọi triệu chứng. Không dùng chatbot để chẩn đoán, kê thuốc hoặc xử lý cấp cứu.

## Hướng KLTN

Chừa quản trị kiến thức/import tài liệu trên Admin, huấn luyện qua giao diện, RAG + LLM, ngữ cảnh hội thoại cho KLTN.
