import mongoose from "mongoose";
export default mongoose.model(
  "Admin",
  new mongoose.Schema(
    {
      username: { type: String, unique: true, required: true },
      password: { type: String, required: true },
      fullName: { type: String, default: "Quản trị viên" },
      role: { type: String, default: "admin" },
    },
    { timestamps: true },
  ),
);
