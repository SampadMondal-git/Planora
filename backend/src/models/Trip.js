import mongoose from "mongoose";

const subNoteSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true },
    text: { type: String, required: true, maxlength: 300 },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true },
    title: { type: String, required: true, maxlength: 120 },
    customDate: { type: String, default: "" },
    subNotes: { type: [subNoteSchema], default: [] },
  },
  { _id: false }
);

const tripSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    location: {
      name: { type: String, required: true, trim: true, maxlength: 200 },
    },
    departureDate: { type: String, required: true },
    departureTime: { type: String, required: true },
    notes: { type: [noteSchema], default: [] },
  },
  { timestamps: true }
);

export const Trip = mongoose.model("Trip", tripSchema);
