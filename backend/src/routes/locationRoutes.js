import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();
const geocodingUrl = "https://geocoding-api.open-meteo.com/v1/search";

router.get(
  "/search",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (query.length < 2 || query.length > 100) {
      return res.status(400).json({ error: "Enter a destination with 2 to 100 characters." });
    }

    const params = new URLSearchParams({
      name: query,
      count: "5",
      language: "en",
      format: "json",
    });
    let response;
    try {
      response = await fetch(`${geocodingUrl}?${params}`, {
        headers: {
          Accept: "application/json",
          "User-Agent": "Planora/1.0",
        },
        signal: AbortSignal.timeout(8000),
      });
    } catch (error) {
      console.error("Open-Meteo geocoding request failed:", error);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    if (!response.ok) {
      console.error(`Open-Meteo geocoding returned HTTP ${response.status}.`);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      console.error("Open-Meteo geocoding returned invalid JSON:", error);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    if (data?.error) {
      console.error("Open-Meteo geocoding returned an API error:", data.reason);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    const features = Array.isArray(data?.results)
      ? data.results.map(({ name, admin1, country }) => ({
          properties: { name, state: admin1, country },
        }))
      : [];
    return res.json({ features });
  })
);

export default router;
