import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LA_FLORESTA, ids, useTestApi } from './helpers.js';

const api = useTestApi();

describe('app', () => {
  it('reports health', async () => {
    const res = await api.get('/health').expect(200);

    assert.deepEqual(res.body, { status: 'ok' });
  });

  it('serves cover images referenced by the API', async () => {
    const est = await api.get(`/api/near/${LA_FLORESTA}`).expect(200);

    const res = await api.get(est.body[0].cover).expect(200);

    assert.equal(res.headers['content-type'], 'image/jpeg');
    assert.ok(res.body.length > 1000);
  });

  it('allows cross-origin reads without credentials', async () => {
    const res = await api.get(`/api/profile/${ids.cafeQuito}`).set('Origin', 'https://evil.example');

    assert.equal(res.headers['access-control-allow-origin'], '*');
    assert.equal(res.headers['access-control-allow-credentials'], undefined);
  });

  it('does not advertise the framework', async () => {
    const res = await api.get('/health');

    assert.equal(res.headers['x-powered-by'], undefined);
  });

  it('returns JSON 404s for unknown routes', async () => {
    const res = await api.get('/api/nope').expect(404);

    assert.deepEqual(res.body, { error: 'Not found' });
  });

  it('returns 400 for a malformed JSON body', async () => {
    await api.post('/api/code')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);
  });
});
