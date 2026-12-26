import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    pair: { type: String, required: true, index: true },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    read: { type: Boolean, default: false },
    hiddenFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    recalledAt: { type: Date, default: null },
    pinnedAt: { type: Date, default: null },
    content: { type: String, default: "", maxlength: 2000 },
    img: { type: String, default: "" },
  },
  { timestamps: true },
);
schema.index({ pair: 1, createdAt: -1 });
export default mongoose.model("Message", schema);
