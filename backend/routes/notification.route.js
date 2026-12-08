import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import {
  deleteNotifications,
  getNotifications,
} from "../controllers/notification.controller.js";

import Notification from "../models/notification.model.js";
const router = express.Router();
router.get("/count", protectRoute, async (req, res) =>
  res.json({
    count: await Notification.countDocuments({
      to: req.user.id,
      from: { $ne: req.user.id },
      read: { $ne: true },
    }),
  }),
);

router.get("/", protectRoute, getNotifications);
router.delete("/", protectRoute, deleteNotifications);

export default router;
