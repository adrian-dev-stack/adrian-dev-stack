import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { DOMParser } from '@xmldom/xmldom';
import sharp from 'sharp';
import { resolvePalette } from './src/theme.mjs';

const readText = rel => readFile(new URL(rel, import.meta.url), 'utf8');
const svgFiles = (await readdir(new URL('cards/', import.meta.url))).filter(f => f.endsWith('.svg'));
const readme = await readText('../README.md');
const config = JSON.parse(await readText('config.json'));
const themeName = config.theme || 'rose';

const expectedLinks = [];
if (config.portfolio) expectedLinks.push(config.portfolio);
for (let i = 0; i < config.projects.length; i += 2) {
  const pair = config.projects.slice(i, i + 2);
  expectedLinks.push(...pair.map(p => p.actions.find(a => a.url)?.url).filter(Boolean));
  expectedLinks.push(...pair.flatMap(p => p.actions.map(a => a.url)).filter(Boolean));
}
expectedLinks.push(...config.links.map(item => item.url));

const actualLinks = [...readme.matchAll(/<a href="([^"]+)"><picture>/g)].map(m =>
  m[1].replaceAll('&amp;', '&')
);
assert.deepEqual(actualLinks, expectedLinks, 'README hyperlinks must match config.json');

const pictureMatches = [
  ...readme.matchAll(
    /<picture><source media="\(prefers-color-scheme: dark\)" srcset="profile\/cards\/([\w-]+)-dark\.svg"><img(?: align="top")? width="(\d+(?:\.\d+)?)%" src="profile\/cards\/\1-light\.svg" alt="([^"]+)"><\/picture>/g
  ),
];
assert.equal(
  pictureMatches.length,
  12 + 3 * config.projects.length,
  'Every card needs paired dark/light SVGs and alt text'
);
assert.deepEqual(
  svgFiles.sort(),
  pictureMatches.flatMap(([, id]) => [`${id}-dark.svg`, `${id}-light.svg`]).sort(),
  'cards/ directory must exactly match README.md image references'
);

const sampleFiles = [];
for (const [, id, widthStr] of pictureMatches) {
  const isProject = /^project-\d+$/.test(id);
  const expectedWidthPx = id.startsWith('link-')
    ? 300
    : id.includes('-action-')
      ? 315
      : isProject || ['stats', 'languages'].includes(id)
        ? 630
        : 1280;
  assert.equal(
    Number(widthStr),
    { 300: 23, 315: 24.5, 630: 49, 1280: 100 }[expectedWidthPx],
    `Unexpected width% for ${id}`
  );

  for (const mode of ['light', 'dark']) {
    const file = `${id}-${mode}.svg`;
    const svg = await readText(`cards/${file}`);
    const palette = resolvePalette(themeName, mode);

    const doc = new DOMParser({
      onError(level, message) {
        throw new Error(`${file} XML ${level}: ${message}`);
      },
    }).parseFromString(svg, 'image/svg+xml');
    const root = doc.documentElement;

    assert.equal(root.namespaceURI, 'http://www.w3.org/2000/svg', file);
    assert.equal(root.localName, 'svg', file);
    assert.equal(Number(root.getAttribute('width')), expectedWidthPx, file);
    if (id === 'header') assert.equal(root.getAttribute('height'), '420', file);
    assert.match(svg, /data:font\/woff2;base64,d09GMg/, `${file} missing embedded WOFF2 font`);
    assert.match(svg, /@keyframes .*?{/s, `${file} missing CSS animation keyframes`);
    assert.match(svg, /prefers-reduced-motion:reduce.*animation:none/, `${file} missing reduced motion rule`);
    assert.ok(svg.includes(palette.cells[3]), `${file} missing theme accent`);

    let sanitized = svg;
    const embeddedImages = Array.from(doc.getElementsByTagName('image'));
    assert.equal(embeddedImages.length, isProject ? 1 : 0, file);

    if (id === 'header') {
      const grid = doc.getElementById('avatar-grid');
      assert.equal(grid?.getElementsByTagName('rect').length, 1600, `${file} avatar must be 40x40`);
      assert.ok(doc.getElementById('hero-glint') && svg.includes('@keyframes white-sweep'), file);
      sanitized = sanitized.replace('url(#name-cells)', '').replace('url(#name-glint-grad)', '');
    }

    if (embeddedImages.length) {
      const href = embeddedImages[0].getAttribute('href');
      assert.match(href, /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/, file);
      const meta = await sharp(Buffer.from(href.split(',')[1], 'base64')).metadata();
      assert.equal(meta.format, 'png', file);
      sanitized = svg.replace(`href="${href}"`, '').replace('url(#project-logo)', '');
    }

    assert.doesNotMatch(
      sanitized,
      /<(?:script|a|foreignObject|animate|set)\b|(?:\s|:)(?:href|on\w+)\s*=|:hover|@import|url\((?!data:font)/i,
      `${file} contains markup stripped by GitHub SVG sanitizer`
    );

    const textNodes = Array.from(doc.getElementsByTagName('text'), el => el.textContent);
    if (textNodes.includes('Sample data')) sampleFiles.push(file);

    const png = await sharp(Buffer.from(svg)).resize({ width: 250 }).png().toBuffer();
    assert.ok(png.length > 200, `${file} failed rasterization check`);
  }
}

console.log(
  `Verified ${svgFiles.length} standalone SVGs, ${pictureMatches.length} light/dark pairs, and ${expectedLinks.length} links. (${sampleFiles.length} sample-labeled SVGs)`
);
