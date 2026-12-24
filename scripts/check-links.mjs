// Fails if a built page points to a page, image or script that isn't in dist/
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const pages = readdirSync('dist', { recursive: true }).filter((f) => f.endsWith('.html'));
const missing = [];
for (const page of pages) {
  const html = readFileSync(`dist/${page}`, 'utf8');
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const file = `dist${decodeURI(url)}`;
    if (!existsSync(url.endsWith('/') ? `${file}index.html` : file)) missing.push(`${page} -> ${url}`);
  }
}
if (missing.length) {
  console.error(`Broken links:\n${missing.join('\n')}`);
  process.exit(1);
}
console.log(`${pages.length} pages checked, no broken links`);
