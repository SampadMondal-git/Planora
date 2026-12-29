import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();
const nominatimUrl = "https://nominatim.openstreetmap.org/search";
const searchCache = new Map();
const minimumRequestInterval = 1000;
const cacheDuration = 60 * 60 * 1000;
let lastRequestAt = 0;
let requestQueue = Promise.resolve();

function fetchNominatim(url) {
  const request = requestQueue.then(async () => {
    const wait = Math.max(0, lastRequestAt + minimumRequestInterval - Date.now());
    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
    lastRequestAt = Date.now();
    return fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "Planora/1.0 (https://planora-bice-delta.vercel.app)",
      },
      signal: AbortSignal.timeout(8000),
    });
  });
  requestQueue = request.then(() => undefined, () => undefined);
  return request;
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

    const params = new URLSearchParams({ q: query, format: "jsonv2", limit: "5" });
    let response;
    try {
      response = await fetchNominatim(`${nominatimUrl}?${params}`);
    } catch (error) {
      console.error("Nominatim location search failed:", error);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    if (!response.ok) {
      console.error(`Nominatim returned HTTP ${response.status}.`);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      console.error("Nominatim returned invalid JSON:", error);
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    if (!Array.isArray(data)) {
      console.error("Nominatim response was not a location array.");
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    const locations = data.flatMap((location) =>
      typeof location?.display_name === "string" && location.display_name
        ? [location.display_name]
        : []
    );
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
