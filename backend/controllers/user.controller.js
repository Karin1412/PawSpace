import { suggestedUsersPipeline } from "../lib/suggestedUsers.js";
import { storeImage } from "../lib/utils/image.js";
import bcrypt from "bcryptjs";
import { v2 as cloudinary } from "cloudinary";

// models
import Notification from "../models/notification.model.js";
import User from "../models/user.model.js";

export const getUserProfile = async (req, res) => {
  const { username } = req.params;

  try {
    const user = await User.findOne({ username, role: "user" }).select(
      "-password -pinnedPost",
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    if (String(user._id) !== String(req.user._id)) {
      user.email = undefined;
      user.followRequests = user.followRequests.filter(
        (x) => String(x) === req.user.id,
      );
    }
    res.status(200).json(user);
  } catch (error) {
    console.log("Error in getUserProfile: ", error.message);
    res.status(500).json({ error: error.message });
  }
};

export const followUnfollowUser = async (req, res) => {
  try {
    const { id } = req.params;
    const userToModify = await User.findById(id);
    const currentUser = await User.findById(req.user._id);

    if (id === req.user._id.toString()) {
      return res
        .status(400)
        .json({ error: "You can't follow/unfollow yourself" });
    }

    if (!userToModify || userToModify.role !== "user" || !currentUser)
      return res.status(400).json({ error: "User not found" });

    const isFollowing = currentUser.following.includes(id);

    if (isFollowing) {
      // Unfollow the user
      await User.findByIdAndUpdate(id, { $pull: { followers: req.user._id } });
      await User.findByIdAndUpdate(req.user._id, { $pull: { following: id } });

      req.app
        .get("io")
        ?.to("user:" + req.user.id)
        .to("user:" + id)
        .emit("follow:changed");
      res.status(200).json({ message: "User unfollowed successfully" });
    } else {
      if (userToModify.isPrivate) {
        const pending = userToModify.followRequests.some(
          (x) => String(x) === String(req.user.id),
        );
        await User.updateOne(
          { _id: id },
          pending
            ? { $pull: { followRequests: req.user.id } }
            : { $addToSet: { followRequests: req.user.id } },
        );
        if (!pending) {
          await Notification.create({
            from: req.user.id,
            to: id,
            type: "followRequest",
          });
          req.app
            .get("io")
            .to("user:" + id)
            .emit("notification:new");
        }
        req.app
          .get("io")
          ?.to("user:" + req.user.id)
          .to("user:" + id)
          .emit("follow:changed");
        return res.json({ pending: !pending });
      }
      // Follow the user
      await User.findByIdAndUpdate(id, { $push: { followers: req.user._id } });
      await User.findByIdAndUpdate(req.user._id, { $push: { following: id } });
      // Send notification to the user
      const newNotification = new Notification({
        type: "follow",
        from: req.user._id,
        to: userToModify._id,
      });

      await newNotification.save();
      req.app
        .get("io")
        ?.to("user:" + userToModify._id)
        .emit("notification:new");

      req.app
        .get("io")
        ?.to("user:" + req.user.id)
        .to("user:" + id)
        .emit("follow:changed");
      res.status(200).json({ message: "User followed successfully" });
    }
  } catch (error) {
    console.log("Error in followUnfollowUser: ", error.message);
    res.status(500).json({ error: error.message });
  }
};

export const getSuggestedUsers = async (req, res) => {
  try {
    const candidates = await User.aggregate(suggestedUsersPipeline(req.user));
    res.json(candidates);
  } catch (e) {
    res.status(500).json({ error: "Không tải được gợi ý kết nối" });
  }
};

export const updateUser = async (req, res) => {
  const { fullName, email, username, currentPassword, newPassword, bio, link } =
    req.body;
  let { profileImg, coverImg } = req.body;

  const userId = req.user._id;

  try {
    let user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (
      (!newPassword && currentPassword) ||
      (!currentPassword && newPassword)
    ) {
      return res
        .status(400)
        .json({
          error: "Please provide both current password and new password",
        });
    }

    if (currentPassword && newPassword) {
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch)
        return res.status(400).json({ error: "Current password is incorrect" });
      if (newPassword.length < 6) {
        return res
          .status(400)
          .json({ error: "Password must be at least 6 characters long" });
      }

      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(newPassword, salt);
    }

    if (profileImg) {
      if (user.profileImg?.startsWith("https://res.cloudinary.com/")) {
        // https://res.cloudinary.com/dyfqon1v6/image/upload/v1712997552/zmxorcxexpdbh8r0bkjb.png
        await cloudinary.uploader.destroy(
          user.profileImg.split("/").pop().split(".")[0],
        );
      }

      profileImg = await storeImage(profileImg);
    }

    if (coverImg) {
      if (user.coverImg?.startsWith("https://res.cloudinary.com/")) {
        await cloudinary.uploader.destroy(
          user.coverImg.split("/").pop().split(".")[0],
        );
      }

      coverImg = await storeImage(coverImg);
    }

    user.fullName = fullName || user.fullName;
    user.email = email || user.email;
    user.username = username || user.username;
    if (typeof req.body.isPrivate === "boolean")
      user.isPrivate = req.body.isPrivate;
    user.bio = bio || user.bio;
    user.link = link || user.link;
    user.profileImg = profileImg || user.profileImg;
    user.coverImg = coverImg || user.coverImg;

    user = await user.save();

    // password should be null in response
    user.password = null;

    return res.status(200).json(user);
  } catch (error) {
    console.log("Error in updateUser: ", error.message);
    res.status(500).json({ error: error.message });
  }
};
export const getUsers = async (req, res) => {
  try {
    const users = await User.find(
      { _id: { $ne: req.user._id }, role: "user", locked: { $ne: true } },
      "username fullName profileImg lastSeen",
    ); // Lấy username và profileImg
    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({ message: "Server Error", error });
  }
};
export const getAuthUser = async (req, res) => {
  try {
    const userId = req.user._id; // Giả sử bạn sử dụng middleware để xác thực người dùng
    const user = await User.findById(userId).select("-password"); // Lấy thông tin người dùng, bỏ qua mật khẩu
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user); // Trả về thông tin người dùng
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
