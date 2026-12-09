import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import mongoose from 'mongoose';

import { config } from '../src/config.js';
import { Client, CodeEntry, Cupon, Establishment, Event, Product } from '../src/models.js';

const dataFile = new URL('./data.json', import.meta.url);

// Images live in public/uploads/seed (see scripts/generate_seed_images.py).
const image = (name) => `/uploads/seed/${name}.jpg`;
const idsOwnedBy = (items, ownerId) => items.filter((i) => i.owner === ownerId).map((i) => i._id);

/** Builds the documents for every collection from seed/data.json. */
export async function loadSeedData() {
  const raw = JSON.parse(await readFile(dataFile, 'utf8'));

  const establishments = raw.establishments.map((e) => ({
    ...e,
    location: [e.longitude, e.latitude],
    website: raw.clients.find((c) => c._id === e.owner)?.website,
    phone: raw.clients.find((c) => c._id === e.owner)?.phone,
    cover: image(e._id),
    views: 0,
  }));
  const products = raw.products.map((p) => ({ ...p, cover: image(p._id) }));
  const cupons = raw.cupons.map((c) => ({ ...c, cover: image(c._id) }));
  const events = raw.events.map((e) => ({ ...e, cover: image(e._id) }));

  // eslint-disable-next-line no-unused-vars
  const clients = raw.clients.map(({ color, ...c }) => ({
    ...c,
    cover: image(`${c._id}-cover`),
    avatar: image(`${c._id}-avatar`),
    establishments: idsOwnedBy(establishments, c._id),
    products: idsOwnedBy(products, c._id),
    cupons: idsOwnedBy(cupons, c._id),
    events: idsOwnedBy(events, c._id),
  }));

  return { clients, establishments, products, cupons, events };
}

/** Replaces all collections with the demo data set. Returns document counts. */
export async function seedDatabase() {
  const data = await loadSeedData();
  const collections = [
    [Client, data.clients],
    [Establishment, data.establishments],
    [Product, data.products],
    [Cupon, data.cupons],
    [Event, data.events],
  ];
  await Promise.all([...collections.map(([Model]) => Model.deleteMany({})), CodeEntry.deleteMany({})]);
  await Promise.all(collections.map(([Model]) => Model.syncIndexes()));
  await Promise.all(collections.map(([Model, docs]) => Model.insertMany(docs)));
  return Object.fromEntries(collections.map(([Model, docs]) => [Model.collection.name, docs.length]));
}

// `npm run seed`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mongoose.connect(config.mongoUri);
  console.log('Seeded:', await seedDatabase());
  await mongoose.disconnect();
}
