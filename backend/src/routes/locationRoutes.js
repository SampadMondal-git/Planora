import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();
const photonUrl = "https://photon.komoot.io/api/";

router.get(
  "/search",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (query.length < 2 || query.length > 100) {
      return res.status(400).json({ error: "Enter a destination with 2 to 100 characters." });
    }

    const params = new URLSearchParams({ q: query, limit: "5" });
    let response;
    try {
      response = await fetch(`${photonUrl}?${params}`, {
        headers: {
          Accept: "application/json",
          "User-Agent": "Planora/1.0",
        },
        signal: AbortSignal.timeout(8000),
      });
    } catch (error) {
      console.error("Photon request failed:", error);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    if (!response.ok) {
      console.error(`Photon returned HTTP ${response.status}.`);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      console.error("Photon returned invalid JSON:", error);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    if (!Array.isArray(data?.features)) {
      console.error("Photon response did not include a features array.");
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    return res.json({ features: data.features });
  })
);

export default router;
