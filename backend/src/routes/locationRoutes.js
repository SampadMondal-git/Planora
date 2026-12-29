import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();
const geocodingUrl = "https://geocoding-api.open-meteo.com/v1/search";
const searchCache = new Map();
const cacheDuration = 10 * 60 * 1000;

function formatLocation(parts) {
  return parts
    .filter((part) => typeof part === "string" && part.trim())
    .filter((part, index, values) => values.indexOf(part) === index)
    .join(", ");
}

router.get(
  "/search",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (query.length < 2 || query.length > 100) {
      return res.status(400).json({ error: "Enter a destination with 2 to 100 characters." });
    }

    const cacheKey = query.toLowerCase();
    const cachedSearch = searchCache.get(cacheKey);
    if (cachedSearch && cachedSearch.expiresAt > Date.now()) {
      return res.json({ locations: cachedSearch.locations });
    }
    if (cachedSearch) searchCache.delete(cacheKey);

    const params = new URLSearchParams({
      name: query,
      count: "100",
      language: "en",
      format: "json",
    });
    let response;
    try {
      response = await fetch(`${geocodingUrl}?${params}`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      });
    } catch (error) {
      console.error("Open-Meteo location search failed:", error);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    if (!response.ok) {
      console.error(`Open-Meteo returned HTTP ${response.status}.`);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      console.error("Open-Meteo returned invalid JSON:", error);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    if (data?.error) {
      console.error("Open-Meteo returned an API error:", data.reason);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    const locations = Array.isArray(data?.results)
      ? data.results.flatMap((result) => {
          const displayName = formatLocation([
            result?.name,
            result?.admin1,
            result?.country,
          ]);
          return displayName ? [displayName] : [];
        })
      : [];
    if (searchCache.size >= 100) {
      searchCache.delete(searchCache.keys().next().value);
    }
    searchCache.set(cacheKey, {
      expiresAt: Date.now() + cacheDuration,
      locations,
    });
    return res.json({ locations });
  })
);

export default router;
