# Kết quả kiểm thử ban đầu – Paw AI v1

Môi trường thực thi Linux, Python 3.12.16, các thư viện cơ bản đã có sẵn.

| Kiểm tra | Kết quả |
|---|---|
| Unittest | 9/9 pass |
| HTTP thực tế qua Uvicorn (localhost) | /health, /ask OK |
| TF-IDF 12 câu hỏi mẫu | Recall@3 1.0, MRR@3 1.0, Hit@1 1.0 |
| LLM adapter (mock HTTP: thành công, timeout, nguồn không hợp lệ) | Pass |
| Semantic/hybrid (mock encoder, mock FAISS: logic điều phối/cache) | Pass |
| Model embedding thật, FAISS thật | Chưa chạy: chưa có thư viện/model trong môi trường |
| API LLM thật | Chưa chạy: không có endpoint/model/key của dự án |
| Windows / Node 26 / MongoDB | Chưa chạy, chưa tích hợp bản AI mới vào frontend/backend |

Bộ 12 câu hỏi được tạo cùng kho kiến thức nhỏ (21 mục); không đại diện cho chất lượng thực tế, không phải benchmark độc lập. File results/tfidf_initial.json lưu từng câu và thứ hạng thực tế của lần chạy. Độ chính xác lâm sàng, khả năng bám nguồn và an toàn chưa được đánh giá chuyên môn. Không tuyên bố "AI chính xác 100%".

Lệnh chạy lại: python -m unittest discover -s tests -v ; python evaluate.py --mode tfidf.
