import { createServer } from "node:http";
import { Server } from "socket.io";
import { SignJWT, jwtVerify } from "jose";
import Admin from "./models/admin.js";
import User from "./models/user.model.js";
import { fileURLToPath } from "node:url";
import extras from "./routes/extras.js";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import dotenv from "dotenv";

import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.route.js";
import postRoutes from "./routes/post.route.js";
import petRoutes from "./routes/petRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js"; // Import conversation routes
import notificationRoutes from "./routes/notification.route.js";

import connectMongoDB from "./db/connectMongoDB.js";
import cookieParser from "cookie-parser";
import { v2 as cloudinary } from "cloudinary";

dotenv.config({ path: fileURLToPath(new URL(".env", import.meta.url)) });

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

import { adminRouter, adminMe } from "./routes/admin.js";
const app = express();
const PORT = process.env.PORT || 5000;

app.disable("x-powered-by");
app.use(helmet());
app.use(
  "/api/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    skip: (req) => req.method === "GET" && req.path === "/me",
    message: { error: "Too many requests" },
  }),
);
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());

app.get("/api/health", (req, res) =>
  res
    .status(mongoose.connection.readyState === 1 ? 200 : 503)
    .json({ ok: mongoose.connection.readyState === 1 }),
);
app.use(
  "/api/v2/admin",
  rateLimit({ windowMs: 900000, limit: 300 }),
  adminRouter,
);
app.get("/api/auth/me", adminMe);
app.use("/api/v2", extras);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/pets", petRoutes);
app.use("/api/messages", conversationRoutes);
app.use("/api/notifications", notificationRoutes);

app.use((req, res) => res.status(404).json({ error: "API route not found" }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error(err.message);
  res.status(err.status || 500).json({ error: "Request failed" });
});

if (
  !process.env.MONGO_URI ||
  !process.env.JWT_SECRET ||
  process.env.JWT_SECRET.length < 32
)
  throw new Error("Configure MONGO_URI and JWT_SECRET (32+ characters)");
await connectMongoDB();
const server = createServer(app);
const io = new Server(server, {
  allowRequest: (req, cb) =>
    cb(
      null,
      !req.headers.origin ||
        req.headers.origin === "http://localhost:3000" ||
        req.headers.origin === "http://127.0.0.1:3000",
    ),
});
app.set("io", io);
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.headers.cookie
      ?.split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith("jwt="))
      ?.slice(4);
    const decoded = (
      await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET), {
        algorithms: ["HS256"],
      })
    ).payload;
    if (decoded.realm === "admin") {
      if (!(await Admin.exists({ _id: decoded.userId }))) throw Error();
      socket.data.admin = true;
      return next();
    }
    const user = await User.findOne({
      _id: decoded.userId,
      role: "user",
      locked: { $ne: true },
    });
    if (!user) throw Error();
    socket.data.userId = user.id;
    next();
  } catch {
    next(new Error("Unauthorized"));
  }
});
const online = new Map();
io.on("connection", (socket) => {
  if (socket.data.admin) {
    socket.join("admins");
    return;
  }
  const id = socket.data.userId;
  socket.join("user:" + id);
  online.set(id, (online.get(id) || 0) + 1);
  socket.emit("presence:list", [...online.keys()]);
  io.emit("presence:update", { id, online: true });
  socket.on("disconnect", async () => {
    const n = (online.get(id) || 1) - 1;
    if (n > 0) {
      online.set(id, n);
      return;
    }
    online.delete(id);
    const lastSeen = new Date();
    io.emit("presence:update", { id, online: false, lastSeen });
    try {
      await User.updateOne({ _id: id }, { $set: { lastSeen } });
    } catch (e) {
      console.error(e.message);
    }
  });
});
server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
