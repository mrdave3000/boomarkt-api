import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CUENCA, LA_FLORESTA, NOWHERE, ids, namesOf, useTestApi } from './helpers.js';

const api = useTestApi();

describe('GET /api/near/:location', () => {
  it('returns establishments ordered from nearest to farthest', async () => {
    const res = await api.get(`/api/near/${LA_FLORESTA}`).expect(200);

    assert.equal(res.body.length, 11);
    assert.equal(res.body[0].name, 'Café Quito — La Floresta');
    assert.equal(res.body.at(-1).name, 'Café Cuenca');
  });

  it('returns the fields the Android app parses, with the owner embedded', async () => {
    const res = await api.get(`/api/near/${LA_FLORESTA}`).expect(200);
    const est = res.body[0];

    assert.equal(est._id, ids.estLaFloresta);
    assert.equal(est.latitude, -0.2105);
    assert.equal(est.longitude, -78.4891);
    assert.deepEqual(est.location, [-78.4891, -0.2105]);
    assert.equal(est.cover, `/uploads/seed/${ids.estLaFloresta}.jpg`);
    assert.equal(est.owner._id, ids.cafeQuito);
    assert.equal(est.owner.brand, 'Café Quito');
    assert.equal(est.owner.category, 'food');
  });

  it('never exposes brand passwords', async () => {
    const { Client } = await import('../src/models.js');
    await Client.collection.updateOne(
      { brand: 'Café Quito' },
      { $set: { password: '$2b$10$hash' } },
    );

    const res = await api.get(`/api/near/${LA_FLORESTA}`).expect(200);

    for (const est of res.body) {
      assert.equal(est.owner.password, undefined);
    }
  });

  it('orders by distance from the requested point', async () => {
    const res = await api.get(`/api/near/${CUENCA}`).expect(200);

    assert.equal(res.body[0].name, 'Café Cuenca');
  });

  it('rejects a malformed location with 400', async () => {
    const res = await api.get('/api/near/not-a-location').expect(400);

    assert.match(res.body.error, /longitude,latitude/);
  });
});

describe('GET /api/category/:category/:location', () => {
  it('only returns establishments of brands in that category', async () => {
    const res = await api.get(`/api/category/food/${LA_FLORESTA}`).expect(200);

    assert.deepEqual(namesOf(res.body), [
      'Café Quito — La Floresta',
      'Café Quito — La Carolina',
      'Café Cuenca',
    ]);
  });

  it('matches the category case-insensitively', async () => {
    const res = await api.get(`/api/category/FOOD/${LA_FLORESTA}`).expect(200);

    assert.equal(res.body.length, 3);
  });

  it('matches whole categories only, not substrings', async () => {
    const res = await api.get(`/api/category/foo/${LA_FLORESTA}`).expect(200);

    assert.deepEqual(res.body, []);
  });

  it('returns an empty list for an unknown category', async () => {
    const res = await api.get(`/api/category/.*/${LA_FLORESTA}`).expect(200);

    assert.deepEqual(res.body, []);
  });
});

describe('GET /api/explore/:location', () => {
  it('returns nearby establishments and items from brands within ~1 km', async () => {
    const res = await api.get(`/api/explore/${LA_FLORESTA}`).expect(200);

    assert.deepEqual(Object.keys(res.body).sort(), ['cupons', 'establishments', 'events', 'products']);
    assert.equal(res.body.establishments[0].name, 'Café Quito — La Floresta');

    const productNames = namesOf(res.body.products);
    assert.ok(productNames.includes('Cold Brew'));
    assert.ok(productNames.includes('Trail Running Shoes'));
    // Hostal Guápulo is ~1.2 km away, outside the explore radius.
    assert.ok(!productNames.includes('Private Room'));
    // Café Cuenca is ~300 km away.
    assert.ok(!productNames.includes('Café de Altura'));
  });

  it('excludes coupons from brands outside the radius', async () => {
    const res = await api.get(`/api/explore/${LA_FLORESTA}`).expect(200);

    // Clínica Sonrisa is ~1.2 km away.
    assert.ok(!namesOf(res.body.cupons).includes('Free Dental Cleaning'));
    assert.ok(namesOf(res.body.cupons).includes('2x1 Cold Brew'));
  });

  it('returns empty item lists where there are no brands nearby', async () => {
    const res = await api.get(`/api/explore/${NOWHERE}`).expect(200);

    assert.deepEqual(res.body.products, []);
    assert.deepEqual(res.body.cupons, []);
    assert.deepEqual(res.body.events, []);
  });
});
