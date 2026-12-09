import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LA_FLORESTA, NOWHERE, namesOf, useTestApi } from './helpers.js';

const api = useTestApi();

describe('GET /api/search/establishment/:location/:query', () => {
  it('finds establishments by name', async () => {
    const res = await api.get(`/api/search/establishment/${LA_FLORESTA}/librería`).expect(200);

    assert.deepEqual(namesOf(res.body), ['Librería Mitad del Mundo']);
    assert.equal(res.body[0].owner.brand, 'Librería Mitad del Mundo');
  });

  it('finds establishments by tag, nearest first', async () => {
    const res = await api.get(`/api/search/establishment/${LA_FLORESTA}/coffee`).expect(200);

    assert.deepEqual(namesOf(res.body), [
      'Café Quito — La Floresta',
      'Café Quito — La Carolina',
      'Café Cuenca',
    ]);
  });

  it('returns 200 and no results for regex syntax instead of a 500', async () => {
    const res = await api.get(`/api/search/establishment/${LA_FLORESTA}/${encodeURIComponent('(((')}`)
      .expect(200);

    assert.deepEqual(res.body, []);
  });

  it('does not let ".*" match everything', async () => {
    const res = await api.get(`/api/search/establishment/${LA_FLORESTA}/.*`).expect(200);

    assert.deepEqual(res.body, []);
  });
});

describe('GET /api/search/{product,cupon,event}/:location/:query', () => {
  it('finds products of nearby brands', async () => {
    const res = await api.get(`/api/search/product/${LA_FLORESTA}/coffee`).expect(200);

    // Café de Altura matches too, but Café Cuenca is far outside the search radius.
    assert.deepEqual(namesOf(res.body).sort(), ['Cold Brew', 'Espresso Doble']);
  });

  it('finds coupons by description', async () => {
    const res = await api.get(`/api/search/cupon/${LA_FLORESTA}/tuesday`).expect(200);

    assert.deepEqual(namesOf(res.body), ['2x1 Cold Brew']);
  });

  it('finds events by tag', async () => {
    const res = await api.get(`/api/search/event/${LA_FLORESTA}/festival`).expect(200);

    assert.deepEqual(namesOf(res.body), ['Andean Film Festival']);
  });

  it('returns nothing when no brands are nearby', async () => {
    const res = await api.get(`/api/search/product/${NOWHERE}/coffee`).expect(200);

    assert.deepEqual(res.body, []);
  });
});

describe('GET /api/search/total/:location/:query', () => {
  it('searches every content type at once', async () => {
    const res = await api.get(`/api/search/total/${LA_FLORESTA}/climbing`).expect(200);

    assert.deepEqual(namesOf(res.body.establishments), ['Andes Outdoor']);
    assert.deepEqual(namesOf(res.body.products), ['Climbing Chalk Bag']);
    assert.deepEqual(namesOf(res.body.cupons), ['Free Gear Check']);
    assert.deepEqual(namesOf(res.body.events), ['Cotopaxi Prep Clinic']);
  });

  it('matches any significant word of a multi-word query', async () => {
    const res = await api.get(`/api/search/total/${LA_FLORESTA}/${encodeURIComponent('poetry cinema')}`)
      .expect(200);

    assert.deepEqual(namesOf(res.body.establishments), ['Cine Floresta']);
    assert.deepEqual(namesOf(res.body.events), ['Poetry Reading']);
  });

  it('rejects overly long queries with 400', async () => {
    await api.get(`/api/search/total/${LA_FLORESTA}/${'x'.repeat(101)}`).expect(400);
  });
});
