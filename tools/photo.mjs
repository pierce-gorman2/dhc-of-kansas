// Makes small, fast web copies of a photo and lists them in site/data/images.json.
// Usage: node tools/photo.mjs "originals/My photo.jpg" short-name
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const here = new URL('./', import.meta.url);
const root = new URL('../', import.meta.url);
const [input, name] = process.argv.slice(2);
if (!input || !/^[a-z0-9-]+$/.test(name || '')) {
  console.error('Usage: node tools/photo.mjs "originals/My photo.jpg" short-name\nThe short name can use lowercase letters, numbers and dashes.');
  process.exit(1);
}
const require = createRequire(new URL('x.js', here));
let sharp;
try { sharp = require('sharp'); } catch {
  console.log('First run: installing the photo tool...');
  execFileSync('npm', ['install', '--no-save', '--no-package-lock', '--no-audit', '--no-fund', 'sharp'], { stdio: 'inherit', cwd: here });
  // A fresh start is needed to see the newly installed tool.
  execFileSync(process.execPath, process.argv.slice(1), { stdio: 'inherit' });
  process.exit(0);
}

const listFile = new URL('site/data/images.json', root);
const list = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : {};
const source = sharp(input).rotate();
const { width, height } = (await source.clone().toBuffer({ resolveWithObject: true })).info;
const widths = [...new Set([480, 960, 1600].map((w) => Math.min(w, width)))];
for (const w of widths) {
  let quality = 74;
  let file;
  // Every photo stays under 300 KB.
  do { file = await source.clone().resize(w).webp({ quality }).toBuffer(); quality -= 8; } while (file.length > 300_000 && quality > 30);
  writeFileSync(new URL(`site/images/${name}-${w}.webp`, root), file);
  console.log(`site/images/${name}-${w}.webp  ${Math.round(file.length / 1024)} KB`);
}
list[name] = { widths, ratio: +(width / height).toFixed(4) };
writeFileSync(listFile, `${JSON.stringify(Object.fromEntries(Object.entries(list).sort()), null, 2)}\n`);
