import {get} from 'node:https';
import {pathToFileURL} from 'node:url';

export const targets = [
  'https://paakspurifiedwater.com/',
  'https://www.paakspurifiedwater.com/',
];
const canonical = targets[0];
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const day = 86400000;

export function evaluateResponse(target, status, headers, expiry, now = Date.now()) {
  const header = name => typeof headers[name] === 'string' ? headers[name] : '';
  let canonicalRedirect = false;
  if (target === targets[1] && redirectStatuses.has(status) && header('location')) {
    try {
      canonicalRedirect = new URL(header('location'), target).href === canonical;
    } catch {
      // Malformed redirect destination fails the availability check.
    }
  }
  return [
    [target === canonical ? 'Homepage HTTP 200' : 'Alias HTTP 200 or canonical HTTPS redirect',
      status === 200 || canonicalRedirect],
    ['TLS validity over 30 days', Number.isFinite(expiry) && expiry - now > 30 * day],
    ['HSTS', /(?:^|;)\s*max-age\s*=\s*[1-9]\d*\s*(?:;|$)/i.test(header('strict-transport-security'))],
    ['MIME protection', /^nosniff$/i.test(header('x-content-type-options'))],
    ['Frame protection', /^(DENY|SAMEORIGIN)$/i.test(header('x-frame-options')) ||
      /(?:^|;)\s*frame-ancestors\s+'(?:self|none)'\s*(?:;|$)/i.test(header('content-security-policy'))],
  ];
}

function inspect(target) {
  const hostname = new URL(target).hostname;
  return new Promise(resolve => {
    const request = get(target, {signal: AbortSignal.timeout(20000)}, response => {
      const expiry = Date.parse(response.socket?.getPeerCertificate?.()?.valid_to);
      const checks = evaluateResponse(target, response.statusCode, response.headers, expiry);
      response.on('error', () => {});
      response.resume();
      for (const [name, ok] of checks) console.log(hostname, name, ok ? 'PASS' : 'FAIL');
      resolve(checks.every(([, ok]) => ok));
    });
    request.on('error', error => {
      console.error(hostname, 'HTTPS check unavailable', error.code || error.name);
      resolve(false);
    });
  });
}

// Importing this module for synthetic tests must never contact either host.
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const results = await Promise.all(targets.map(inspect));
  if (!results.every(Boolean)) process.exitCode = 1;
}
