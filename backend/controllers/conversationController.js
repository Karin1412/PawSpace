import Message from "../models/message.js";
import User from "../models/user.model.js";
import Preference from "../models/chatPreference.js";
import { createChatHandlers } from "../lib/chatHandlers.js";
export const {
  createOrUpdateConversation,
  getConversation,
  getRecentChats,
  markRead,
  updateSettings,
  clearConversation,
  messageAction,
} = createChatHandlers({ Message, User, Preference });
