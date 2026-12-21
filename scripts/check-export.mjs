import {readdirSync,readFileSync,existsSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
const root=resolve('out');const walk=p=>readdirSync(p).flatMap(n=>{const f=join(p,n);return statSync(f).isDirectory()?walk(f):[f]});
const pages=walk(root).filter(p=>p.endsWith('.html')&&!p.includes('404'));let failures=[];let count=0;
const titles=new Set(),descriptions=new Set();
for(const page of pages){const html=readFileSync(page,'utf8');const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
const description=html.match(/<meta name="description" content="([^"]+)"/)?.[1];
if(!description||descriptions.has(description)||titles.has(title))failures.push(page+': duplicate title or missing/duplicate description');
titles.add(title);descriptions.add(description);
if(!html.slice(0,1024).includes('<meta charset="utf-8">'))failures.push(page+': missing early charset');
for(const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(match[1]);
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);if(new Set(ids).size!==ids.length)failures.push(`${page}: duplicate ID`);
if(!/<h1\b/.test(html))failures.push(`${page}: missing main heading`);
if(!/<title>[^<]+<\/title>/.test(html))failures.push(`${page}: missing title`);
for(const image of html.matchAll(/<img\b[^>]*>/g)){if(!/\balt="[^"]*"/.test(image[0]))failures.push(`${page}: missing image alt`);for(const variant of (image[0].match(/srcSet="([^"]+)"/i)?.[1]||'').split(',')){const url=variant.trim().split(/\s+/)[0];if(url.startsWith('/')&&!existsSync(join(root,url)))failures.push(`${page}: missing responsive image ${url}`);}}
if(!html.includes('rel="canonical"'))failures.push(`${page}: missing canonical`);
for(const m of html.matchAll(/<(a|img)\b[^>]*>/g)){const tag=m[0];const url=tag.match(/(?:href|src)="([^"]+)"/)?.[1];if(!url)continue;count++;
if(tag.includes('target="_blank"')&&!tag.includes('noopener'))failures.push(`${page}: unsafe new tab`);
if(!url.startsWith('/'))continue;const [path,fragment]=url.split('#');const base=join(root,path);const target=[base,base+'.html',join(base,'index.html')].find(f=>existsSync(f)&&statSync(f).isFile());if(!target){failures.push(`${page}: missing ${url}`);continue;}if(fragment&&target.endsWith('.html')&&!readFileSync(target,'utf8').includes(`id="${fragment}"`))failures.push(`${page}: missing anchor ${url}`);
}}
for(const file of ['robots.txt','sitemap.xml'])if(!existsSync(join(root,file)))failures.push(`Missing ${file}`);
if(failures.length){console.error(failures.join('\n'));process.exit(1);}console.log(`Verified ${pages.length} pages and ${count} link/image references.`);
