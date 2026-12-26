import express from "express";
import {
  createOrUpdateConversation,
  getConversation,
  getRecentChats,
  markRead,
  updateSettings,
  clearConversation,
  messageAction,
} from "../controllers/conversationController.js";
import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

// Gửi tin nhắn hoặc tạo mới cuộc trò chuyện
router.post("/send", protectRoute, createOrUpdateConversation);

// Lấy cuộc trò chuyện giữa hai người
router.get("/conversation/:receiverId", protectRoute, getConversation);

// Lấy danh sách các cuộc trò chuyện gần đây
router.post("/read/:receiverId", protectRoute, markRead);
router.get("/recent", protectRoute, getRecentChats);

router.patch("/settings/:receiverId", protectRoute, updateSettings);
router.delete("/conversation/:receiverId", protectRoute, clearConversation);
router.patch(
  "/conversation/:receiverId/messages/:messageId",
  protectRoute,
  messageAction,
);

export default router;
