import mongoose from "mongoose";

const petSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    species: {
      type: String,
      required: true,
    },
    age: {
      type: Number,
      min: 0, // Thêm trường age
      required: true,
    },
    ageUnit: { type: String, enum: ["year", "month"], default: "year" },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // Reference to the User model
      required: true,
    },
    img: {
      type: String,
    },
  },
  { timestamps: true },
);

const Pet = mongoose.model("Pet", petSchema);

export default Pet;
