import { after, before, beforeEach } from 'node:test';

import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { seedDatabase } from '../seed/seed.js';

// Coordinates are "longitude,latitude", as the Android app sends them.
export const LA_FLORESTA = '-78.4891,-0.2105';
export const CUENCA = '-79.0059,-2.9001';
export const NOWHERE = '0,0'; // Gulf of Guinea, nothing nearby

export const ids = {
  cafeQuito: 'a00000000000000000000001',
  libreria: 'a00000000000000000000002',
  andesOutdoor: 'a00000000000000000000004',
  clinica: 'a00000000000000000000006',
  hostal: 'a00000000000000000000007',
  cafeCuenca: 'a00000000000000000000009',
  estLaFloresta: 'b00000000000000000000001',
  estLaCarolina: 'b00000000000000000000002',
  estCine: 'b00000000000000000000004',
  estCuenca: 'b00000000000000000000011',
  coldBrew: 'c00000000000000000000001',
  coupon2x1: 'd00000000000000000000001',
  latteArtNight: 'e00000000000000000000001',
  missing: 'f00000000000000000000000',
};

/**
 * Starts an in-memory MongoDB for the test file and reseeds it before every test.
 * Returns a supertest agent for the Express app.
 */
export function useTestApi() {
  let mongo;
  const api = request(createApp({ logRequests: false }));

  before(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });

  beforeEach(async () => {
    await seedDatabase();
  });

  after(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
  });

  return api;
}

export const namesOf = (docs) => docs.map((d) => d.name);
