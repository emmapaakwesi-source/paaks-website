import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const walk=p=>readdirSync(p).flatMap(n=>{const f=join(p,n);return statSync(f).isDirectory()?walk(f):[f]});
const errors=[];const files=walk('out');
// Require the reviewed host-specific policies in the release artifact.
const headerRules=readFileSync('out/_headers','utf8').replace(/\r\n/g,'\n').trim();
const requiredRules=['paakspurifiedwater.com','www.paakspurifiedwater.com'].map(host=>[
  'https://'+host+'/*',
  '  Strict-Transport-Security: max-age=300',
  '  X-Content-Type-Options: nosniff',
  '  X-Frame-Options: SAMEORIGIN',
].join('\n')).join('\n\n');
if(headerRules!==requiredRules)errors.push('Unexpected website response-header policy');
if(!files.some(f=>f.endsWith('.html')))errors.push('No HTML pages to check');
const publicRobotsFile=join('out','robots.txt');
for(const file of files){if(file.endsWith('.map'))errors.push(`${file}: published source map`);if(file.endsWith('.txt')&&file!==publicRobotsFile)errors.push(`${file}: unused text page payload published`);if(file.endsWith('.md'))errors.push(`${file}: internal markdown published`);if(!file.endsWith('.html'))continue;
const html=readFileSync(file,'utf8');const policy=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
if(!policy||!policy.includes("object-src 'none'")||!policy.includes("base-uri 'none'"))errors.push(`${file}: missing page CSP`);
const scriptRule=policy?.split(';').find(x=>x.trim().startsWith('script-src '))||'';if(scriptRule.includes('unsafe-inline')||scriptRule.includes('unsafe-eval'))errors.push(`${file}: unsafe script policy`);
const directives=(policy||'').split(';').map(d=>d.trim());
if(!html.includes('<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy"') ||
   directives.filter(d=>/^script-src\s/i.test(d)).length!==1 ||
   directives.some(d=>/^script-src-elem\b/i.test(d)) ||
   !directives.includes("script-src-attr 'none'") ||
   !directives.includes("form-action 'self'") ||
   !/^script-src 'self' https:\/\/www\.googletagmanager\.com(?: 'sha256-[A-Za-z0-9+/]{43}=')+$/.test(scriptRule.trim()))
  errors.push(file+': unexpected script or form policy');
if(/<(?:a|img|script|iframe)\b[^>]*\s(?:src|href)\s*=\s*["']\s*\/\//i.test(html))
  errors.push(file+': protocol-relative URL');
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))if(!/\bsrc=/.test(m[1])&&m[2]){const hash=`'sha256-${createHash('sha256').update(m[2]).digest('base64')}'`;if(!scriptRule.includes(hash))errors.push(`${file}: inline script hash mismatch`);}
if(!html.includes('name="referrer" content="no-referrer"'))errors.push(`${file}: missing referrer meta`);
if(/<(?:a|img|script|iframe)\b[^>]*(?:src|href)="(?:javascript:|http:\/\/)/i.test(html))errors.push(`${file}: insecure URL`);
}
for(const file of ['src/app/site-content.tsx','src/app/referral-programme.tsx'])if(/from ['"]next\/link['"]/.test(readFileSync(file,'utf8')))errors.push(`${file}: static site must use document links`);
if(errors.length){console.error(errors.join('\n'));process.exit(1);}console.log('Security export checks passed: CSP hashes, referrer policy, URL schemes and artifact hygiene.');
