import Notification from "../models/notification.model.js";

export const getNotifications = async (req, res) => {
  try {
    const userId = req.user._id;

    const notifications = await Notification.find({
      to: userId,
      from: { $ne: userId },
    })
      .sort({ createdAt: -1, _id: -1 })
      .populate({
        path: "from",
        select: "username profileImg",
      });

    await Notification.updateMany(
      { _id: { $in: notifications.map((n) => n._id) } },
      { read: true },
    );
    req.app
      .get("io")
      .to("user:" + userId)
      .emit("notification:read");

    res.status(200).json(notifications);
  } catch (error) {
    console.log("Error in getNotifications function", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const deleteNotifications = async (req, res) => {
  try {
    const userId = req.user._id;

    await Notification.deleteMany({ to: userId });

    req.app
      .get("io")
      .to("user:" + userId)
      .emit("notification:read");
    res.status(200).json({ message: "Notifications deleted successfully" });
  } catch (error) {
    console.log("Error in deleteNotifications function", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};
