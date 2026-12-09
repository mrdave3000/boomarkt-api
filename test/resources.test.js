import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ids, namesOf, useTestApi } from './helpers.js';

const api = useTestApi();

describe('GET /api/establishment/:id', () => {
  it('returns the establishment with the owner and their catalogue', async () => {
    const res = await api.get(`/api/establishment/${ids.estLaFloresta}`).expect(200);

    assert.equal(res.body.name, 'Café Quito — La Floresta');
    assert.equal(res.body.owner.brand, 'Café Quito');
    assert.deepEqual(namesOf(res.body.owner.products), ['Cold Brew', 'Espresso Doble']);
    assert.deepEqual(namesOf(res.body.owner.cupons), ['2x1 Cold Brew']);
    assert.deepEqual(namesOf(res.body.owner.events), ['Latte Art Night']);
  });

  it('counts a view on every request', async () => {
    await api.get(`/api/establishment/${ids.estCine}`).expect(200);
    await api.get(`/api/establishment/${ids.estCine}`).expect(200);
    const res = await api.get(`/api/establishment/${ids.estCine}`).expect(200);

    assert.equal(res.body.views, 3);
  });

  it('returns 404 for an unknown id instead of crashing', async () => {
    await api.get(`/api/establishment/${ids.missing}`).expect(404);
    // The server must still be up.
    await api.get(`/api/establishment/${ids.estCine}`).expect(200);
  });

  it('returns 404 for a malformed id', async () => {
    await api.get('/api/establishment/not-an-id').expect(404);
  });
});

describe('GET /api/profile/:id', () => {
  it('returns the brand profile with all of its content embedded', async () => {
    const res = await api.get(`/api/profile/${ids.cafeQuito}`).expect(200);

    assert.equal(res.body.brand, 'Café Quito');
    assert.equal(res.body.category, 'food');
    assert.equal(res.body.premium, true);
    assert.deepEqual(namesOf(res.body.establishments), [
      'Café Quito — La Floresta',
      'Café Quito — La Carolina',
    ]);
    assert.equal(res.body.products.length, 2);
    assert.equal(res.body.cupons[0]._id, ids.coupon2x1);
    assert.equal(res.body.events[0]._id, ids.latteArtNight);
  });

  it('does not expose the password', async () => {
    const res = await api.get(`/api/profile/${ids.cafeQuito}`).expect(200);

    assert.equal(res.body.password, undefined);
  });

  it('returns 404 for an unknown brand', async () => {
    const res = await api.get(`/api/profile/${ids.missing}`).expect(404);

    assert.deepEqual(res.body, { error: 'Not found' });
  });
});

describe('GET /api/product/:id', () => {
  it('returns the product with its owner and their establishments', async () => {
    const res = await api.get(`/api/product/${ids.coldBrew}`).expect(200);

    assert.equal(res.body.name, 'Cold Brew');
    assert.equal(res.body.price, 3.5);
    assert.equal(res.body.owner.brand, 'Café Quito');
    assert.equal(res.body.owner.establishments.length, 2);
    assert.equal(res.body.owner.establishments[0].latitude, -0.2105);
  });

  it('returns 404 for an unknown product', async () => {
    await api.get(`/api/product/${ids.missing}`).expect(404);
  });
});

describe('GET /api/cupon/:id', () => {
  it('returns the coupon with its owner and their establishments', async () => {
    const res = await api.get(`/api/cupon/${ids.coupon2x1}`).expect(200);

    assert.equal(res.body.name, '2x1 Cold Brew');
    assert.equal(res.body.owner._id, ids.cafeQuito);
    assert.equal(res.body.owner.establishments.length, 2);
  });

  it('returns 404 for an unknown coupon', async () => {
    await api.get(`/api/cupon/${ids.missing}`).expect(404);
  });
});

describe('GET /api/event/:id', () => {
  it('returns the event with owner and location embedded', async () => {
    const res = await api.get(`/api/event/${ids.latteArtNight}`).expect(200);

    assert.equal(res.body.name, 'Latte Art Night');
    assert.equal(res.body.owner.brand, 'Café Quito');
    assert.equal(res.body.location._id, ids.estLaFloresta);
    assert.equal(res.body.location.owner, ids.cafeQuito);
  });

  it('serialises dates as ISO-8601 UTC, which the Android app parses', async () => {
    const res = await api.get(`/api/event/${ids.latteArtNight}`).expect(200);

    assert.equal(res.body.startTime, '2027-01-15T23:00:00.000Z');
    assert.equal(res.body.endTime, '2027-01-16T02:00:00.000Z');
  });

  it('returns 404 for an unknown event', async () => {
    await api.get(`/api/event/${ids.missing}`).expect(404);
  });
});
