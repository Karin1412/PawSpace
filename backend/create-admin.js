import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Admin from "./models/admin.js";
import { fileURLToPath } from "node:url";
dotenv.config({ path: fileURLToPath(new URL(".env", import.meta.url)) });
const { ADMIN_USERNAME, ADMIN_PASSWORD, MONGO_URI } = process.env;
try {
  if (!ADMIN_USERNAME?.trim()) throw Error("Thiếu ADMIN_USERNAME trong .env");
  if (!ADMIN_PASSWORD) throw Error("Thiếu ADMIN_PASSWORD trong .env");
  if (ADMIN_PASSWORD.length < 12 || Buffer.byteLength(ADMIN_PASSWORD) > 72)
    throw Error("Mật khẩu cần ít nhất 12 ký tự và tối đa 72 byte");
  if (!MONGO_URI) throw Error("Thiếu MONGO_URI");
  await mongoose.connect(MONGO_URI);
  if (await Admin.exists({ username: ADMIN_USERNAME.trim() }))
    throw Error("Admin đã tồn tại");
  await Admin.create({
    username: ADMIN_USERNAME.trim(),
    password: await bcrypt.hash(ADMIN_PASSWORD, 12),
  });
  console.log("Admin created");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
