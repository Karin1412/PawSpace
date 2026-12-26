import mongoose from "mongoose";
const id = mongoose.Schema.Types.ObjectId;
const schema = new mongoose.Schema(
  {
    owner: { type: id, ref: "User", required: true },
    peer: { type: id, ref: "User", required: true },
    nickname: { type: String, default: "", maxlength: 60 },
    blocked: { type: Boolean, default: false },
    clearedAt: { type: Date, default: null },
    pinnedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
schema.index({ owner: 1, peer: 1 }, { unique: true });
export default mongoose.model("ChatPreference", schema);
