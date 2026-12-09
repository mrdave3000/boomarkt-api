import { badRequest } from './errors.js';

export const MAX_QUERY_LENGTH = 100;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Builds a case-insensitive regex from a free-text search query.
 *
 * Multi-word queries match any word of 5-18 letters (the original behaviour).
 * Input is escaped, so user text can never inject regex syntax (or a ReDoS pattern)
 * into the MongoDB query.
 */
export function buildSearchRegex(rawQuery) {
  const query = String(rawQuery ?? '').trim();
  if (query.length === 0) {
    throw badRequest('Search query is required');
  }
  if (query.length > MAX_QUERY_LENGTH) {
    throw badRequest(`Search query must be at most ${MAX_QUERY_LENGTH} characters`);
  }
  const words = query.match(/[A-Za-zÀ-ÿ]{5,18}/g);
  const terms = words && words.length > 1 ? words : [query];
  return new RegExp(terms.map(escapeRegex).join('|'), 'i');
}

/** Mongo filter matching name, description or tags against the regex. */
export const textFilter = (regex) => ({
  $or: [{ name: regex }, { description: regex }, { tags: regex }],
});
