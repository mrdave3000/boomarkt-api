import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseLocation } from '../src/lib/geo.js';

describe('parseLocation', () => {
  it('parses "longitude,latitude" into a [lng, lat] pair', () => {
    assert.deepEqual(parseLocation('-78.4891,-0.2105'), [-78.4891, -0.2105]);
  });

  it('accepts integers and surrounding whitespace', () => {
    assert.deepEqual(parseLocation(' 10 , 20 '), [10, 20]);
  });

  for (const bad of ['', 'abc', '1', '1,2,3', '1,', ',2', 'NaN,1', 'Infinity,1']) {
    it(`rejects malformed input ${JSON.stringify(bad)} with a 400`, () => {
      assert.throws(() => parseLocation(bad), { status: 400 });
    });
  }

  it('rejects coordinates outside the valid range', () => {
    assert.throws(() => parseLocation('181,0'), { status: 400 });
    assert.throws(() => parseLocation('0,91'), { status: 400 });
    assert.throws(() => parseLocation('-180.5,0'), { status: 400 });
  });
});
