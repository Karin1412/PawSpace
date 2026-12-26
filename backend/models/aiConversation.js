import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: { type: String, required: true, maxlength: 100 },
    autoTitle: { type: Boolean, default: true },
    legacy: { type: Boolean, default: false },
    deleted: { type: Boolean, default: false },
    lastActivity: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

schema.index({ owner: 1, deleted: 1, lastActivity: -1 });
schema.index(
  { owner: 1, legacy: 1 },
  { unique: true, partialFilterExpression: { legacy: true } },
);
export default mongoose.model("AIConversation", schema);
