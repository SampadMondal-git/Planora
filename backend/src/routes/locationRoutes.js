import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();
const photonUrl = "https://photon.komoot.io/api/";
const openMeteoUrl = "https://geocoding-api.open-meteo.com/v1/search";
const searchCache = new Map();
const cacheDuration = 10 * 60 * 1000;

function formatLocation(parts) {
  return parts
    .filter((part) => typeof part === "string" && part.trim())
    .filter((part, index, values) => values.indexOf(part) === index)
    .join(", ");
}

async function fetchPhotonLocations(query) {
  const params = new URLSearchParams({ q: query, limit: "50" });
  const response = await fetch(`${photonUrl}?${params}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": "Planora/1.0 (https://planora-bice-delta.vercel.app)",
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Photon returned HTTP ${response.status}.`);

  const data = await response.json();
  if (!Array.isArray(data?.features)) {
    throw new Error("Photon response did not include a features array.");
  }
  return data.features.flatMap((feature) => {
    const properties = feature?.properties;
    const displayName = formatLocation([
      properties?.name,
      properties?.housenumber,
      properties?.street,
      properties?.city,
      properties?.district,
      properties?.county,
      properties?.state,
      properties?.country,
    ]);
    return displayName ? [displayName] : [];
  });
}

async function fetchOpenMeteoLocations(query) {
  const params = new URLSearchParams({
    name: query,
    count: "50",
    language: "en",
    format: "json",
  });
  const response = await fetch(`${openMeteoUrl}?${params}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Open-Meteo returned HTTP ${response.status}.`);
  }

  const data = await response.json();
  if (data?.error) {
    throw new Error(`Open-Meteo returned an API error: ${data.reason}`);
  }
  return Array.isArray(data?.results)
    ? data.results.flatMap((result) => {
        const displayName = formatLocation([
          result?.name,
          result?.admin1,
          result?.country,
        ]);
        return displayName ? [displayName] : [];
      })
    : [];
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

    const [photonResult, openMeteoResult] = await Promise.allSettled([
      fetchPhotonLocations(query),
      fetchOpenMeteoLocations(query),
    ]);
    if (photonResult.status === "rejected") {
      console.warn("Photon location search failed:", photonResult.reason);
    }
    if (openMeteoResult.status === "rejected") {
      console.error("Open-Meteo location search failed:", openMeteoResult.reason);
    }
    if (photonResult.status === "rejected" && openMeteoResult.status === "rejected") {
      return res.status(502).json({ error: "Destination search is unavailable right now. Try again." });
    }

    const seenLocations = new Set();
    const locations = [
      ...(photonResult.status === "fulfilled" ? photonResult.value : []),
      ...(openMeteoResult.status === "fulfilled" ? openMeteoResult.value : []),
    ].filter((location) => {
      const key = location.toLowerCase();
      if (seenLocations.has(key)) return false;
      seenLocations.add(key);
      return true;
    });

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
