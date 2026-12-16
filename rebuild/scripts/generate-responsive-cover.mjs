import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const original = new URL('../public/assets/manual-cats/2026/manual-cats-capa-digital-2026.jpg', import.meta.url);
const source = await readFile(original);
const digest = createHash('sha256').update(source).digest('hex');
if (digest !== 'd63ae8f1ac4037d85e712da570999e437aadd4357485c719e57e587a7a6561ce') throw new Error('Canonical digital cover hash mismatch');
for (const width of [480, 768, 961]) {
  const target = new URL(`../public/assets/manual-cats/2026/manual-cats-capa-digital-2026-w${width}.webp`, import.meta.url);
  const result = await sharp(source).resize({ width, withoutEnlargement: true }).webp({ quality: 82, effort: 6 }).toFile(fileURLToPath(target));
  if (result.width !== width || result.size >= source.length) throw new Error(`Responsive cover invalid: ${width} ${result.size}`);
  console.log(`RESPONSIVE_COVER_PASS width=${result.width} height=${result.height} bytes=${result.size}`);
}
