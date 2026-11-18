import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeToken } from '../src/utils/tokenUtils.ts';

test('JWT payloads that already align to a Base64 block decode without additional padding', () => {
  const payload = Buffer.from('{"exp":1900000000}').toString('base64url');
  assert.equal(payload.length % 4, 0);
  assert.deepEqual(decodeToken(`header.${payload}.signature`), { exp: 1900000000 });
});

test('session-versioned tokens accept Base64URL and UTF-8 claims', () => {
  const claims = { exp: 1900000000, sub: 'tròchơi😀', session_version: 2 };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  assert.deepEqual(decodeToken(`header.${payload}.signature`), claims);
});
