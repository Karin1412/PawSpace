import {
  createProfilePinHandler,
  orderProfilePosts,
} from "../lib/profilePin.js";
import { visiblePosts } from "../lib/utils/privacy.js";
import { storeImage } from "../lib/utils/image.js";
import Notification from "../models/notification.model.js";
import Post from "../models/post.model.js";
import User from "../models/user.model.js";
import { v2 as cloudinary } from "cloudinary";

export const createPost = async (req, res) => {
  try {
    const { text, communityId } = req.body;
    if (
      communityId &&
      !(await Post.db
        .model("Community")
        .exists({ _id: communityId, members: req.user._id }))
    )
      return res.status(403).json({ error: "Bạn chưa tham gia cộng đồng" });
    let { img } = req.body;
    const userId = req.user._id.toString();

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (!text && !img) {
      return res.status(400).json({ error: "Post must have text or image" });
    }

    if (img) {
      img = await storeImage(img);
    }

    const newPost = new Post({
      user: userId,
      communityId: communityId || null,
      text,
      img,
    });

    await newPost.save();
    res.status(201).json(newPost);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
    console.log("Error in createPost controller: ", error);
  }
};

export const deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post || post.hidden) {
      return res.status(404).json({ error: "Post not found" });
    }

    if (post.user.toString() !== req.user._id.toString()) {
      return res
        .status(401)
        .json({ error: "You are not authorized to delete this post" });
    }

    if (post.img?.startsWith("https://res.cloudinary.com/")) {
      const imgId = post.img.split("/").pop().split(".")[0];
      await cloudinary.uploader.destroy(imgId);
    }

    await Post.findByIdAndDelete(req.params.id);
    await User.updateOne(
      { _id: req.user._id, pinnedPost: req.params.id },
      { $set: { pinnedPost: null } },
    );
    await Post.db.model("Bookmark").deleteMany({ post: req.params.id });
    req.app.get("io")?.emit("post:changed");

    res.status(200).json({ message: "Post deleted successfully" });
  } catch (error) {
    console.log("Error in deletePost controller: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const commentOnPost = async (req, res) => {
  try {
    const { text } = req.body;
    const postId = req.params.id;
    const userId = req.user._id;

    if (!text) {
      return res.status(400).json({ error: "Text field is required" });
    }
    const post = await Post.findOne({
      _id: postId,
      ...(await visiblePosts(req.user)),
    });
    if (
      post?.communityId &&
      !(await Post.db
        .model("Community")
        .exists({ _id: post.communityId, members: userId }))
    )
      return res.status(403).json({ error: "Bạn chưa tham gia cộng đồng" });

    if (!post || post.hidden) {
      return res.status(404).json({ error: "Post not found" });
    }

    const comment = { user: userId, text };

    post.comments.push(comment);
    await post.save();
    if (String(userId) !== String(post.user)) {
      await Notification.create({
        from: userId,
        to: post.user,
        type: "comment",
        post: postId,
      });
      req.app
        .get("io")
        ?.to("user:" + post.user)
        .emit("notification:new");
    }
    await post.populate("comments.user", "username fullName profileImg");

    req.app.get("io")?.emit("post:changed");
    res.status(200).json(post);
  } catch (error) {
    console.log("Error in commentOnPost controller: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const likeUnlikePost = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id: postId } = req.params;

    const post = await Post.findOne({
      _id: postId,
      ...(await visiblePosts(req.user)),
    });
    if (
      post?.communityId &&
      !(await Post.db
        .model("Community")
        .exists({ _id: post.communityId, members: userId }))
    )
      return res.status(403).json({ error: "Bạn chưa tham gia cộng đồng" });

    if (!post || post.hidden) {
      return res.status(404).json({ error: "Post not found" });
    }

    const userLikedPost = post.likes.includes(userId);

    if (userLikedPost) {
      // Unlike post
      await Post.updateOne({ _id: postId }, { $pull: { likes: userId } });
      await User.updateOne({ _id: userId }, { $pull: { likedPosts: postId } });

      const updatedLikes = post.likes.filter(
        (id) => id.toString() !== userId.toString(),
      );
      req.app.get("io")?.emit("post:changed");
      res.status(200).json(updatedLikes);
    } else {
      // Like post
      await Post.updateOne({ _id: postId }, { $addToSet: { likes: userId } });
      await User.updateOne(
        { _id: userId },
        { $addToSet: { likedPosts: postId } },
      );

      const notification = new Notification({
        from: userId,
        to: post.user,
        type: "like",
        post: postId,
      });
      if (String(userId) !== String(post.user)) {
        await notification.save();
        req.app
          .get("io")
          ?.to("user:" + post.user)
          .emit("notification:new");
      }

      const updatedLikes = (await Post.findById(postId)).likes;
      req.app.get("io")?.emit("post:changed");
      res.status(200).json(updatedLikes);
    }
  } catch (error) {
    console.log("Error in likeUnlikePost controller: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const getAllPosts = async (req, res) => {
  try {
    const posts = await Post.find({
      ...(await visiblePosts(req.user)),
      communityId: null,
    })
      .sort({ createdAt: -1 })
      .populate({
        path: "user",
        select: "username fullName profileImg",
      })
      .populate({
        path: "comments.user",
        select: "username fullName profileImg",
      });

    if (posts.length === 0) {
      return res.status(200).json([]);
    }

    res.status(200).json(posts);
  } catch (error) {
    console.log("Error in getAllPosts controller: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const getLikedPosts = async (req, res) => {
  const userId = req.params.id;

  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "User not found" });

    const likedPosts = await Post.find({
      ...(await visiblePosts(req.user)),
      _id: { $in: user.likedPosts },
    })
      .populate({
        path: "user",
        select: "username fullName profileImg",
      })
      .populate({
        path: "comments.user",
        select: "username fullName profileImg",
      });

    res.status(200).json(likedPosts);
  } catch (error) {
    console.log("Error in getLikedPosts controller: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const getFollowingPosts = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "User not found" });

    const following = user.following;

    const feedPosts = await Post.find({
      ...(await visiblePosts(req.user)),
      communityId: null,
      $and: [{ user: { $in: following } }],
    })
      .sort({ createdAt: -1 })
      .populate({
        path: "user",
        select: "username fullName profileImg",
      })
      .populate({
        path: "comments.user",
        select: "username fullName profileImg",
      });

    res.status(200).json(feedPosts);
  } catch (error) {
    console.log("Error in getFollowingPosts controller: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const setProfilePin = createProfilePinHandler({ Post, User });

export const getUserPosts = async (req, res) => {
  try {
    const { username } = req.params;

    const user = await User.findOne({ username });
    if (!user) return res.status(404).json({ error: "User not found" });

    const posts = await Post.find({
      ...(await visiblePosts(req.user)),
      communityId: null,
      $and: [{ user: user._id }],
    })
      .sort({ createdAt: -1 })
      .populate({
        path: "user",
        select: "username fullName profileImg",
      })
      .populate({
        path: "comments.user",
        select: "username fullName profileImg",
      });

    res.status(200).json(orderProfilePosts(posts, user.pinnedPost));
  } catch (error) {
    console.log("Error in getUserPosts controller: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
