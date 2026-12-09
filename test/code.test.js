import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CodeEntry } from '../src/models.js';
import { useTestApi } from './helpers.js';

const api = useTestApi();

const redeem = (body) => api.post('/api/code').send(body);
const valid = { email: 'user@example.com', DeviceID: 'device-1', code: '1240001' };

describe('POST /api/code', () => {
  it('stores a new code', async () => {
    const res = await redeem(valid).expect(201);

    assert.deepEqual(res.body, { store: true });
    const saved = await CodeEntry.findOne({ DeviceID: 'device-1' }).lean();
    assert.equal(saved.email, 'user@example.com');
    assert.equal(saved.code, 1240001);
  });

  it('accepts the code as a number', async () => {
    await redeem({ ...valid, code: 1240001 }).expect(201);
  });

  it('refuses a second redemption from the same email, ignoring case', async () => {
    await redeem(valid).expect(201);

    const res = await redeem({ ...valid, email: 'USER@Example.com', DeviceID: 'device-2', code: '1240002' })
      .expect(200);

    assert.deepEqual(res.body, { store: false });
  });

  it('refuses a second redemption from the same device', async () => {
    await redeem(valid).expect(201);

    const res = await redeem({ ...valid, email: 'other@example.com', code: '1240002' }).expect(200);

    assert.deepEqual(res.body, { store: false });
  });

  it('refuses a code that was already used', async () => {
    await redeem(valid).expect(201);

    const res = await redeem({ ...valid, email: 'other@example.com', DeviceID: 'device-2' }).expect(200);

    assert.deepEqual(res.body, { store: false });
  });

  it('does not treat a similar email as a duplicate', async () => {
    await redeem(valid).expect(201);

    // The 2016 API matched emails as a regex substring, so this was wrongly refused.
    const res = await redeem({ email: 'auser@example.com', DeviceID: 'device-2', code: '1240002' })
      .expect(201);

    assert.deepEqual(res.body, { store: true });
  });

  it('cannot be used to probe stored emails with regex syntax', async () => {
    await redeem(valid).expect(201);

    await redeem({ email: '.*@.*', DeviceID: 'device-2', code: '1240002' }).expect(400);
  });

  for (const [field, value] of [
    ['code', '1250001'],
    ['code', '124001'],
    ['code', 'abc'],
    ['email', 'not-an-email'],
    ['email', undefined],
    ['DeviceID', ''],
    ['DeviceID', undefined],
  ]) {
    it(`rejects ${field}=${JSON.stringify(value)} with 400`, async () => {
      const res = await redeem({ ...valid, [field]: value }).expect(400);

      assert.equal(typeof res.body.error, 'string');
      assert.equal(await CodeEntry.countDocuments(), 0);
    });
  }
});
