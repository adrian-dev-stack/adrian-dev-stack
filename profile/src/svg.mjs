import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';
import { resolvePalette } from './theme.mjs';

const require = createRequire(import.meta.url);
const fontCache = new Map();

export function xmlEscape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function rect(x, y, width, height, fill, radius = 0, extra = '') {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}"${extra}/>`;
}

export function square(x, y, size, fill, radius = 2) {
  return rect(x, y, size, size, fill, radius);
}

export function motion(body, delay = 0, kind = 'pop') {
  return `<g class="${kind}" style="--d:${delay.toFixed(3)}s">${body}</g>`;
}

export function repeat(count, fn) {
  let out = '';
  for (let i = 0; i < count; i++) out += fn(i);
  return out;
}

export function fitFontSize(value, maxWidth, maxSize) {
  const length = Math.max(1, [...String(value)].length);
  return Math.min(maxSize, Math.floor(maxWidth / (0.61 * length)));
}

async function embedFontRange(chars, range) {
  if (!chars) return '';
  const key = `${range}:${chars}`;
  if (!fontCache.has(key)) {
    const fontPath = require.resolve(
      `@fontsource/jetbrains-mono/files/jetbrains-mono-${range}-600-normal.woff2`
    );
    const subset = await subsetFont(await readFile(fontPath), chars, {
      targetFormat: 'woff2',
      keepFeatures: [],
      noHinting: true,
      preserveNameIds: [0, 13, 14],
    });
    fontCache.set(
      key,
      `@font-face{font-family:'JetBrains Mono';font-weight:600;src:url(data:font/woff2;base64,${subset.toString('base64')}) format('woff2')}`
    );
  }
  return fontCache.get(key);
}

const BASE_ANIMATION_CSS = `
text{font:600 1em 'JetBrains Mono',monospace;font-variant-ligatures:none}
@media (prefers-reduced-motion:no-preference){
 .pop,.flip,.drop,.draw,.light,.rise,.spark{transform-box:fill-box;transform-origin:center;animation:pop 12s ease-out calc(var(--d,0s) - var(--phase)) infinite both}
 .flip{animation-name:flip}
 .drop{animation-name:drop}
 .rise{animation-name:rise}
 .draw{animation-name:draw;transform-origin:top}
 .light{animation-name:light}
 .spark{animation-name:spark}
}
@keyframes pop{0%,84%,100%{opacity:0;transform:scale(.12)}1.5%{opacity:1;transform:scale(1.08)}2.6%,81%{opacity:1;transform:scale(1)}}
@keyframes rise{0%,84%,100%{opacity:0;transform:translateY(7px)}3%,81%{opacity:1;transform:none}}
@keyframes flip{0%,84%,100%{opacity:0;transform:perspective(450px) rotateY(-89deg)}4%,81%{opacity:1;transform:none}}
@keyframes drop{0%,84%,100%{opacity:0;transform:translateY(-24px)}1.8%,81%{opacity:1;transform:none}}
@keyframes draw{0%,84%,100%{transform:scaleY(0)}4%,81%{transform:scaleY(1)}}
@keyframes light{0%,84%,100%{opacity:0;transform:scale(.4)}2%,81%{opacity:1;transform:none}2%,9%,16%,81%{fill:var(--red)}12%{fill:var(--shine)}}
@keyframes spark{0%,84%,100%{opacity:0}2%,81%{opacity:1}0%,6%{fill:var(--shine)}10%,81%{fill:var(--accent)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

const EXTRA_FONT_RANGES = [
  [/[\u0100-\u1eff]/u, 'latin-ext'],
  [/[ĂăĐđĨĩŨũƠơƯư\u1ea0-\u1ef9]/u, 'vietnamese'],
  [/[\u0400-\u04ff]/u, 'cyrillic'],
  [/[\u0370-\u03ff]/u, 'greek'],
];

export function createCanvas(mode, themeName = 'rose') {
  const palette = resolvePalette(themeName, mode);
  const usedChars = new Set();

  function text(x, y, value, size = 24, fill = palette.ink, anchor = 'start') {
    const str = String(value);
    for (const ch of str) usedChars.add(ch);
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" style="font-size:${size}px">${xmlEscape(str)}</text>`;
  }

  async function renderSvg({ w, h, alt, body, frame }) {
    const sorted = [...usedChars].sort();
    const isBasicLatin = ch =>
      ch.codePointAt(0) <= 255 || /[\u2000-\u206f\u2190-\u2193]/u.test(ch);

    let fontFaces = await embedFontRange(sorted.filter(isBasicLatin).join(''), 'latin');
    const extended = sorted.filter(ch => !isBasicLatin(ch));
    if (extended.length) {
      for (const [pattern, range] of EXTRA_FONT_RANGES) {
        const subset = extended.filter(ch => pattern.test(ch)).join('');
        if (subset) fontFaces += await embedFontRange(subset, range);
      }
    }

    const cardFrame =
      frame ?? rect(1, 1, w - 2, h - 2, palette.bg, 22, ` stroke="${palette.border}" stroke-width="2"`);
    // Hero card runs from frame 0; lower cards start on hold so offscreen images never look empty.
    const phase = w === 1280 && h === 420 ? '0s' : '2.4s';

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" style="--phase:${phase};--red:${palette.cells[3]};--accent:${palette.cells[4]};--shine:${palette.shine}">
<title>${xmlEscape(alt)}</title>
<style>${fontFaces}${BASE_ANIMATION_CSS}</style>
${cardFrame}
${body}
</svg>\n`;
  }

  return { p: palette, text, svg: renderSvg, mode };
}

const iconIndex = new Map(
  Object.values(simpleIcons)
    .filter(icon => icon && typeof icon.path === 'string')
    .flatMap(icon => [
      [icon.title.toLowerCase(), icon.path],
      [icon.slug.toLowerCase(), icon.path],
    ])
);

const CUSTOM_FILL_ICONS = {
  linkedin:
    'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  twitter:
    'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
};

export function brandIcon(name, x, y, size, color) {
  const key = String(name).trim().toLowerCase();

  if (key === 'java') {
    return `<g transform="translate(${x} ${y}) scale(${size / 32})" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">
      <path d="M18 1c1 4-10 5-5 10l3 3M22 5c-8 3-6 6-4 8"/>
      <path d="M11 14c-9 1-7 4 1 4 4 0 8-.6 10-1M8 18l2 6c1 3 11 3 12 0l1-6M23 17c6-3 8 4 1 5"/>
      <path d="M6 25c-7 3 3 4 11 4 4 0 8-.5 10-2M14 31c6 0 12-.6 15-2"/>
    </g>`;
  }

  const iconPath = iconIndex.get(key) ?? CUSTOM_FILL_ICONS[key];
  if (iconPath) {
    return `<g transform="translate(${x} ${y}) scale(${size / 24})"><path fill="${color}" d="${iconPath}"/></g>`;
  }

  const strokePath =
    key === 'email' || key === 'mail'
      ? 'M2 4h20v16H2z M2 5l10 8 10-8'
      : 'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18';

  return `<g transform="translate(${x} ${y}) scale(${size / 24})"><path fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" d="${strokePath}"/></g>`;
}
