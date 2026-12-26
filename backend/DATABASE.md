# PawSpace – backend foundation
Use a NEW MongoDB database pawspace_db. Existing data is not migrated.
Install Node 20+ and MongoDB Community Server or Atlas. Copy .env.example to .env and configure MONGO_URI and a random JWT_SECRET (32+ characters). Run npm install (not npm ci, because socket.io is newly added), then npm run dev. GET /api/health should return ok after connection.
Collections: users, posts (embedded comments and likes), pets, notifications, bookmarks, communities, reports, petreminders, aiturns, messages. The old conversation model is retained for reference only; new chat uses messages with a canonical pair key and sender/receiver references. No old message migration.
Chat: POST /api/messages/send with receiverId, content, img; GET /api/messages/conversation/:receiverId returns last 100 messages. Socket.IO authenticates via jwt cookie and emits message:new to sender and receiver rooms after persistence. Frontend 2.4 remains demo; integration is pending. Image data URLs are limited to 2 MB of encoded text; production should use object storage. No presence, typing, read receipts or pagination cursor yet.
Admin isolation, complete admin API, search parity and moderation are pending; do not deploy publicly. Existing admin implementation is legacy. No runtime integration tests were performed.

## Cập nhật AI 3.6 (thay thế hướng dẫn tạo DB mới cho AI)
Giữ DB hiện có. Thêm collection aiconversations và trường conversation vào aiturns; xem README.md ở thư mục gốc. Lịch sử cũ không bị reset. Quan hệ users 1:N aiconversations; aiconversations 1:N aiturns. Owner được lưu trên cả hai để kiểm tra quyền.

## Cập nhật 3.8
chatpreferences (owner, peer, nickname, blocked, clearedAt, pinnedAt; unique owner+peer).
messages thêm hiddenFor, recalledAt, pinnedAt. users thêm pinnedPost. Giữ database hiện có; các thay đổi chat và profile được kiểm tra quyền, không ảnh hưởng collection AI.
