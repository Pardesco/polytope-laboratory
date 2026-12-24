// SPDX-License-Identifier: GPL-3.0-only
// Rebuild desktop/assets/polytope.ico from polytope.svg. The mark is the bitruncated 5-cell seen down its
// A4 Coxeter plane, which gives it ten-fold symmetry. Run: node scripts/create-desktop-icon.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const assets = path.resolve(__dirname, '..', 'desktop', 'assets');
const sizes = [16, 24, 32, 48, 64, 128, 256];

async function main() {
  const svg = fs.readFileSync(path.join(assets, 'polytope.svg'), 'utf8');
  const browser = await chromium.launch();
  const images = [];
  for (const size of sizes) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    images.push(await page.screenshot({ omitBackground: true }));
  }
  await browser.close();
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  images.forEach((image, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(sizes[i] % 256, entry);
    header.writeUInt8(sizes[i] % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(image.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += image.length;
  });
  fs.writeFileSync(path.join(assets, 'polytope.ico'), Buffer.concat([header, ...images]));
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
