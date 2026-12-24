import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluateResponse, targets} from './check-hosting.mjs';

const [apex, alias] = targets;
const now = 0;
const expiry = 31 * 86400000;
const protectedHeaders = {
  'strict-transport-security': 'max-age=300',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "frame-ancestors 'self'",
};
const results = (target, status, headers = protectedHeaders, expires = expiry) =>
  Object.fromEntries(evaluateResponse(target, status, headers, expires, now));
const allPass = checks => Object.values(checks).every(Boolean);
const first = checks => Object.values(checks)[0];

test('apex and alias can each return a protected HTTPS homepage', () => {
  assert.equal(allPass(results(apex, 200)), true);
  assert.equal(allPass(results(alias, 200)), true);
});
test('www permits only the expected canonical HTTPS redirect', () => {
  assert.equal(allPass(results(alias, 301, {...protectedHeaders, location: apex})), true);
  for (const location of ['http://paakspurifiedwater.com/', 'https://example.invalid/',
    'https://paakspurifiedwater.com/unexpected', '/', 'not a valid destination']) {
    assert.equal(first(results(alias, 302, {...protectedHeaders, location})), false);
  }
  assert.equal(first(results(apex, 301, {...protectedHeaders, location: apex})), false);
  assert.equal(first(results(alias, 503)), false);
});
test('redirect does not excuse missing security headers on www', () => {
  const checks = results(alias, 302, {location: apex});
  assert.equal(first(checks), true);
  assert.equal(checks.HSTS, false);
  assert.equal(checks['MIME protection'], false);
  assert.equal(checks['Frame protection'], false);
});
test('expired, unknown and near-expiry certificates fail', () => {
  for (const expires of [NaN, -1, 30 * 86400000]) {
    assert.equal(results(apex, 200, protectedHeaders, expires)['TLS validity over 30 days'], false);
  }
});
test('nonprotective header values fail', () => {
  const checks = results(apex, 200, {
    'strict-transport-security': 'max-age=0',
    'x-content-type-options': 'sniff',
    'content-security-policy': 'frame-ancestors *',
  });
  assert.equal(checks.HSTS, false);
  assert.equal(checks['MIME protection'], false);
  assert.equal(checks['Frame protection'], false);
});
test('X-Frame-Options can supply anti-framing protection', () => {
  const checks = results(apex, 200, {...protectedHeaders,
    'content-security-policy': '', 'x-frame-options': 'DENY'});
  assert.equal(checks['Frame protection'], true);
});
