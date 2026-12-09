import mongoose from 'mongoose';

import { Client, CodeEntry, Cupon, Establishment, Event, Product } from '../models.js';
import { badRequest, notFound } from '../lib/errors.js';
import {
  EXPLORE_RADIUS_DEG,
  SEARCH_RADIUS_DEG,
  TOTAL_SEARCH_RADIUS_DEG,
  nearestTo,
  parseLocation,
  within,
} from '../lib/geo.js';
import { buildSearchRegex, textFilter } from '../lib/search.js';

const NEAR_LIMIT = 96;
const EXPLORE_ESTABLISHMENT_LIMIT = 48;
const EXPLORE_ITEM_LIMIT = 32;
const SEARCH_LIMIT = 50;

const PROFILE_FIELDS = 'firstName premium lastName about views likes followers brand email '
  + 'cover avatar establishments cupons events products licence website adress phone '
  + 'facebook instagram twitter category';

const CODE_PATTERN = /^124\d{4}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw notFound();
  }
  return id;
}

function orNotFound(doc) {
  if (!doc) {
    throw notFound();
  }
  return doc;
}

/** Ids of brands that have at least one establishment inside the circle. */
async function ownersWithin(point, radiusDeg) {
  return Establishment.distinct('owner', { location: within(point, radiusDeg) });
}

// --- Map & explore ----------------------------------------------------------

export async function getEstablishmentsNearMe(req, res) {
  const point = parseLocation(req.params.location);
  const establishments = await Establishment.find({ location: nearestTo(point) })
    .limit(NEAR_LIMIT)
    .populate('owner');
  res.json(establishments);
}

export async function exploreNearMe(req, res) {
  const point = parseLocation(req.params.location);
  const owners = await ownersWithin(point, EXPLORE_RADIUS_DEG);
  const byOwner = { owner: { $in: owners } };

  const [establishments, products, cupons, events] = await Promise.all([
    Establishment.find({ location: nearestTo(point) })
      .limit(EXPLORE_ESTABLISHMENT_LIMIT)
      .populate('owner'),
    Product.find(byOwner).limit(EXPLORE_ITEM_LIMIT),
    Cupon.find(byOwner).limit(EXPLORE_ITEM_LIMIT),
    Event.find(byOwner).limit(EXPLORE_ITEM_LIMIT),
  ]);
  res.json({ establishments, products, cupons, events });
}

export async function getEstablishmentsNearMeWithCategory(req, res) {
  const point = parseLocation(req.params.location);
  const category = String(req.params.category);
  // Exact, case-insensitive match. Collation avoids building a regex from user input.
  const owners = await Client.find({ category })
    .collation({ locale: 'en', strength: 2 })
    .distinct('_id');
  const establishments = await Establishment.find({
    owner: { $in: owners },
    location: nearestTo(point),
  })
    .limit(NEAR_LIMIT)
    .populate('owner');
  res.json(establishments);
}

// --- Single resources -------------------------------------------------------

export async function getEstablishmentById(req, res) {
  const id = requireObjectId(req.params.id);
  // Counting the view and reading the document is one atomic operation.
  const establishment = await Establishment.findByIdAndUpdate(
    id,
    { $inc: { views: 1 } },
    { new: true },
  ).populate({
    path: 'owner',
    populate: [{ path: 'products' }, { path: 'cupons' }, { path: 'events' }],
  });
  res.json(orNotFound(establishment));
}

export async function getProfileById(req, res) {
  const id = requireObjectId(req.params.id);
  const client = await Client.findById(id)
    .select(PROFILE_FIELDS)
    .populate('establishments cupons events products');
  res.json(orNotFound(client));
}

export async function getProductById(req, res) {
  const id = requireObjectId(req.params.id);
  const product = await Product.findById(id)
    .populate({ path: 'owner', populate: { path: 'establishments' } });
  res.json(orNotFound(product));
}

export async function getCuponById(req, res) {
  const id = requireObjectId(req.params.id);
  const cupon = await Cupon.findById(id)
    .populate({ path: 'owner', populate: { path: 'establishments' } });
  res.json(orNotFound(cupon));
}

export async function getEventById(req, res) {
  const id = requireObjectId(req.params.id);
  const event = await Event.findById(id).populate('owner location');
  res.json(orNotFound(event));
}

// --- Search -----------------------------------------------------------------

export async function searchEstablishmentsByQuery(req, res) {
  const point = parseLocation(req.params.location);
  const regex = buildSearchRegex(req.params.query);
  const establishments = await Establishment.find({
    ...textFilter(regex),
    location: nearestTo(point),
  })
    .limit(SEARCH_LIMIT)
    .populate('owner');
  res.json(establishments);
}

function searchOwnedItems(Model) {
  return async (req, res) => {
    const point = parseLocation(req.params.location);
    const regex = buildSearchRegex(req.params.query);
    const owners = await ownersWithin(point, SEARCH_RADIUS_DEG);
    const items = await Model.find({ ...textFilter(regex), owner: { $in: owners } })
      .limit(SEARCH_LIMIT);
    res.json(items);
  };
}

export const searchProductByQuery = searchOwnedItems(Product);
export const searchCuponByQuery = searchOwnedItems(Cupon);
export const searchEventByQuery = searchOwnedItems(Event);

export async function searchTotalByQuery(req, res) {
  const point = parseLocation(req.params.location);
  const regex = buildSearchRegex(req.params.query);
  const owners = await ownersWithin(point, TOTAL_SEARCH_RADIUS_DEG);
  const owned = { ...textFilter(regex), owner: { $in: owners } };

  const [establishments, products, cupons, events] = await Promise.all([
    Establishment.find({ ...textFilter(regex), location: nearestTo(point) })
      .limit(SEARCH_LIMIT)
      .populate('owner'),
    Product.find(owned).limit(SEARCH_LIMIT),
    Cupon.find(owned).limit(SEARCH_LIMIT),
    Event.find(owned).limit(SEARCH_LIMIT),
  ]);
  res.json({ establishments, products, cupons, events });
}

// --- Promo codes --------------------------------------------------------------

/**
 * Registers a promo code. Each email, device and code may be used once.
 * Responds { store: true } when stored, { store: false } when already used.
 */
export async function storeCode(req, res) {
  const { email, DeviceID, code } = req.body ?? {};
  if (typeof DeviceID !== 'string' || DeviceID.trim() === '') {
    throw badRequest('DeviceID is required');
  }
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email)) {
    throw badRequest('A valid email is required');
  }
  if (!CODE_PATTERN.test(String(code))) {
    throw badRequest('Code must be 7 digits starting with 124');
  }

  const entry = {
    email: email.trim().toLowerCase(),
    DeviceID: DeviceID.trim(),
    code: Number(code),
  };
  const existing = await CodeEntry.exists({
    $or: [{ email: entry.email }, { DeviceID: entry.DeviceID }, { code: entry.code }],
  });
  if (existing) {
    res.json({ store: false });
    return;
  }
  await CodeEntry.create(entry);
  res.status(201).json({ store: true });
}
