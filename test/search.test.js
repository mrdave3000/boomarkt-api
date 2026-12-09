import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MAX_QUERY_LENGTH, buildSearchRegex } from '../src/lib/search.js';

describe('buildSearchRegex', () => {
  it('matches a single term case-insensitively', () => {
    const regex = buildSearchRegex('coffee');
    assert.ok(regex.test('Specialty COFFEE'));
    assert.ok(!regex.test('tea'));
  });

  it('matches any word of 5-18 letters in a multi-word query', () => {
    const regex = buildSearchRegex('climbing trekking gear');
    assert.ok(regex.test('trekking poles'));
    assert.ok(regex.test('climbing chalk'));
    // "gear" is shorter than 5 letters, so it is not a search term on its own.
    assert.ok(!regex.test('gear only'));
  });

  it('keeps accented words together', () => {
    const regex = buildSearchRegex('librería quiteña');
    assert.ok(regex.test('Librería Mitad del Mundo'));
  });

  it('treats regex metacharacters as literal text', () => {
    const regex = buildSearchRegex('a.c');
    assert.ok(regex.test('a.c'));
    assert.ok(!regex.test('abc'));
  });

  it('does not throw on invalid regex syntax', () => {
    assert.doesNotThrow(() => buildSearchRegex('(((['));
    assert.ok(buildSearchRegex('(((').test('a((( b'));
  });

  it('neutralises catastrophic-backtracking patterns', () => {
    const regex = buildSearchRegex('(a+)+$');
    const start = performance.now();
    regex.test(`${'a'.repeat(40)}!`);
    assert.ok(performance.now() - start < 50);
  });

  it('rejects empty and overly long queries with a 400', () => {
    assert.throws(() => buildSearchRegex('   '), { status: 400 });
    assert.throws(() => buildSearchRegex('x'.repeat(MAX_QUERY_LENGTH + 1)), { status: 400 });
  });
});
