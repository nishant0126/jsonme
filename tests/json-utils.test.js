import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectAllKeys,
  extractFieldValues,
  formatJson,
  formatJsonPath,
  getJsonStats,
  minifyJson,
  parseJsonWithDetails,
  sortJsonKeys,
} from '../src/json-utils.js';

test('parseJsonWithDetails parses valid JSON', () => {
  const res = parseJsonWithDetails('{"a": 1, "b": [true, null]}');
  assert.equal(res.ok, true);
  assert.deepEqual(res.data, { a: 1, b: [true, null] });
});

test('parseJsonWithDetails reports error on invalid JSON', () => {
  const res = parseJsonWithDetails('{\n  "a": 1,\n}');
  assert.equal(res.ok, false);
  assert.ok(res.error.length > 0);
});

test('formatJson formats with custom indentation', () => {
  const formatted = formatJson('{"b":2,"a":1}', 2);
  assert.equal(formatted, '{\n  "b": 2,\n  "a": 1\n}');
});

test('minifyJson removes whitespace', () => {
  const minified = minifyJson('{\n  "a": 1,\n  "b": [ 2, 3 ]\n}');
  assert.equal(minified, '{"a":1,"b":[2,3]}');
});

test('sortJsonKeys sorts nested object keys recursively', () => {
  const input = { z: 1, a: { d: 4, b: 2 }, m: [{ y: 1, x: 2 }] };
  const sorted = sortJsonKeys(input);
  assert.deepEqual(Object.keys(sorted), ['a', 'm', 'z']);
  assert.deepEqual(Object.keys(sorted.a), ['b', 'd']);
  assert.deepEqual(Object.keys(sorted.m[0]), ['x', 'y']);
});

test('formatJsonPath formats dot and bracket notation', () => {
  assert.equal(formatJsonPath([]), '$');
  assert.equal(formatJsonPath(['users', 0, 'name']), '$.users[0].name');
  assert.equal(formatJsonPath(['first-name', 'a"b']), '$["first-name"]["a\\"b"]');
});

test('getJsonStats computes bytes, nodes, keys, and max depth', () => {
  const raw = '{"a":{"b":1},"c":[true,false]}';
  const data = JSON.parse(raw);
  const stats = getJsonStats(data, raw);
  assert.equal(stats.bytes, raw.length);
  assert.equal(stats.keyCount, 3);
  assert.equal(stats.maxDepth, 2);
  assert.equal(stats.totalNodes, 6);
});

test('collectAllKeys returns sorted unique keys across nested structures', () => {
  const data = {
    users: [{ id: 1, name: 'Alice' }, { id: 2, role: 'admin' }],
    meta: { count: 2 },
  };
  assert.deepEqual(collectAllKeys(data), ['count', 'id', 'meta', 'name', 'role', 'users']);
});

test('extractFieldValues extracts all values by simple key name', () => {
  const data = {
    users: [
      { id: 1, name: 'Alice', active: true },
      { id: 2, name: 'Bob', active: false },
      { id: 3, name: 'Alice', active: null },
    ],
    author: { name: 'Charlie' },
  };
  const res = extractFieldValues(data, 'name');
  assert.equal(res.totalMatches, 4);
  assert.deepEqual(
    res.items.map((i) => i.value),
    ['Alice', 'Bob', 'Alice', 'Charlie']
  );
  assert.equal(res.items[0].path, '$.users[0].name');
});

test('extractFieldValues supports dot/bracket path, unique, and skipNull options', () => {
  const data = {
    users: [
      { name: 'Alice', tag: 'dev' },
      { name: 'Bob', tag: 'dev' },
      { name: null, tag: 'ops' },
    ],
    other: { name: 'Ignored' },
  };
  const pathRes = extractFieldValues(data, 'users.name', { unique: true, skipNull: true });
  assert.equal(pathRes.totalMatches, 2);
  assert.deepEqual(
    pathRes.items.map((i) => i.value),
    ['Alice', 'Bob']
  );

  const indexRes = extractFieldValues(data, '$.users[1].tag');
  assert.deepEqual(
    indexRes.items.map((i) => i.value),
    ['dev']
  );
});
