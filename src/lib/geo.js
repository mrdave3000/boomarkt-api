import { badRequest } from './errors.js';

// Search radii in degrees, used with flat $geoWithin/$center queries exactly as in
// the original API. 0.01° is roughly 1.1 km at the equator.
export const EXPLORE_RADIUS_DEG = 0.01;
export const SEARCH_RADIUS_DEG = 0.02;
export const TOTAL_SEARCH_RADIUS_DEG = 0.04;

/**
 * Parses a "longitude,latitude" path segment (GeoJSON order, as sent by the app).
 * @returns {[number, number]} [longitude, latitude]
 */
export function parseLocation(raw) {
  const parts = String(raw ?? '').split(',');
  if (parts.length !== 2) {
    throw badRequest('Location must be "longitude,latitude"');
  }
  const [lng, lat] = parts.map((p) => (p.trim() === '' ? NaN : Number(p)));
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    throw badRequest('Location must contain two numbers');
  }
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
    throw badRequest('Location is out of range');
  }
  return [lng, lat];
}

/** Nearest-first query on the legacy 2d index. */
export const nearestTo = (point) => ({ $nearSphere: point });

/** Points inside a flat circle around `point` (radius in degrees). */
export const within = (point, radiusDeg) => ({
  $geoWithin: { $center: [point, radiusDeg] },
});
