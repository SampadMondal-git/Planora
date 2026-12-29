import { Router } from "express";
import mongoose from "mongoose";
import { Trip } from "../models/Trip.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^\d{2}:\d{2}$/;

router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const trips = await Trip.find({ userId: req.userId }).sort({ updatedAt: -1 });
    return res.json({ trips });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const locationName = req.body?.location?.name;
    const { departureDate, departureTime } = req.body ?? {};

    if (typeof locationName !== "string" || !locationName.trim() || locationName.length > 200) {
      return res.status(400).json({ error: "Choose a valid destination." });
    }
    if (typeof departureDate !== "string" || !datePattern.test(departureDate)) {
      return res.status(400).json({ error: "Choose a valid departure date." });
    }
    if (typeof departureTime !== "string" || !timePattern.test(departureTime)) {
      return res.status(400).json({ error: "Choose a valid departure time." });
    }

    const trip = await Trip.create({
      userId: req.userId,
      location: { name: locationName.trim() },
      departureDate,
      departureTime,
      notes: [
        {
          id: Date.now(),
          title: "Start planning",
          customDate: departureDate,
          subNotes: [],
        },
      ],
    });
    return res.status(201).json({ trip });
  })
);

router.get(
  "/:tripId",
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.tripId)) {
      return res.status(400).json({ error: "Invalid trip id." });
    }
    const trip = await Trip.findOne({
      _id: req.params.tripId,
      userId: req.userId,
    });
    if (!trip) return res.status(404).json({ error: "Trip not found." });
    return res.json({ trip });
  })
);

router.patch(
  "/:tripId/notes",
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.tripId)) {
      return res.status(400).json({ error: "Invalid trip id." });
    }
    const { notes } = req.body ?? {};
    if (
      !Array.isArray(notes) ||
      notes.length > 365 ||
      !notes.every(
        (note) =>
          note &&
          Number.isFinite(note.id) &&
          typeof note.title === "string" &&
          note.title.length <= 120 &&
          Array.isArray(note.subNotes) &&
          note.subNotes.length <= 100 &&
          note.subNotes.every(
            (subNote) =>
              subNote &&
              Number.isFinite(subNote.id) &&
              typeof subNote.text === "string" &&
              subNote.text.length <= 300 &&
              typeof subNote.completed === "boolean"
          )
      )
    ) {
      return res.status(400).json({ error: "The trip notes are invalid." });
    }

    const trip = await Trip.findOneAndUpdate(
      { _id: req.params.tripId, userId: req.userId },
      { $set: { notes } },
      { new: true, runValidators: true }
    );
    if (!trip) return res.status(404).json({ error: "Trip not found." });
    return res.json({ trip });
  })
);

router.delete(
  "/:tripId",
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.tripId)) {
      return res.status(400).json({ error: "Invalid trip id." });
    }
    const trip = await Trip.findOneAndDelete({
      _id: req.params.tripId,
      userId: req.userId,
    });
    if (!trip) return res.status(404).json({ error: "Trip not found." });
    return res.json({ message: "Trip deleted." });
  })
);

export default router;
