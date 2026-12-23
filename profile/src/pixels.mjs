import { motion, rect, repeat, square } from './svg.mjs';

// 5x7 pixel bitmap glyphs stored as 5-bit row bitmasks.
const PIXEL_FONT = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [15, 16, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 16, 30, 1, 1, 30],
  6: [14, 16, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 1, 14],
  '-': [0, 0, 0, 14, 0, 0, 0],
  ' ': [0, 0, 0, 0, 0, 0, 0],
};

export function renderNameMatrix(name, palette) {
  const letters = String(name)
    .toUpperCase()
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .replaceAll('Đ', 'D');

  if (!/^[A-Z0-9 -]{1,8}$/.test(letters)) {
    throw new Error('Display name for the pixel matrix must be 1 to 8 ASCII letters, digits, hyphens, or spaces.');
  }

  const cols = Math.max(27, letters.length * 6 + 1);
  const step = Math.floor(816 / cols);
  const left = 826 - (cols * step) / 2;
  const top = 185 - (7 * step) / 2;
  const startCol = (cols - (letters.length * 6 - 1)) / 2;

  let seed = 246;
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };

  let backdrop = '';
  let litCells = '';
  let clipShapes = '';

  for (let x = 0; x < cols; x++) {
    let columnMarkup = '';
    let activeMarkup = '';
    const relCol = x - startCol;
    const glyph = letters[Math.floor(relCol / 6)];

    for (let y = 0; y < 7; y++) {
      const px = left + x * step;
      const py = top + y * step;
      const size = step - (step > 22 ? 4 : 3);
      const radius = +(step * 0.13).toFixed(2);
      const isLit = Boolean(glyph && relCol >= 0 && relCol % 6 < 5 && (PIXEL_FONT[glyph][y] & (16 >> (relCol % 6))));
      const roll = nextRand();
      const shadeIndex = roll < 0.68 ? 0 : roll < 0.93 ? 1 : 2;

      columnMarkup += square(px, py, size, palette.cells[shadeIndex], radius);
      clipShapes += square(px, py, size, 'white', radius);
      if (isLit) activeMarkup += square(px, py, size, 'inherit', radius);
    }

    backdrop += motion(columnMarkup, 0.012 * x, 'rise');
    if (activeMarkup) litCells += motion(activeMarkup, 0.34 + (x / cols) * 1.14);
  }

  const glintSweep = `<defs>
<clipPath id="name-cells">${clipShapes}</clipPath>
<linearGradient id="name-glint-grad" x1="0" y1="0" x2="1" y2=".28">
  <stop stop-color="#FFFFFF" stop-opacity="0"/>
  <stop offset=".32" stop-color="#FFFFFF" stop-opacity=".24"/>
  <stop offset=".5" stop-color="#FFFFFF" stop-opacity=".98"/>
  <stop offset=".68" stop-color="#FFFFFF" stop-opacity=".24"/>
  <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
</linearGradient></defs>
<style>
@media (prefers-reduced-motion:no-preference){
 #hero-glint{animation:white-sweep 12s ease-in-out infinite}
}
@keyframes white-sweep{
 0%,14%,48%,49%,81%,100%{transform:translateX(0)}
 30%,31%,64%,65%{transform:translateX(1080px)}
}
</style>
<g clip-path="url(#name-cells)"><rect id="hero-glint" x="164" y="70" width="246" height="226" fill="url(#name-glint-grad)"/></g>`;

  return `${backdrop}<g fill="${palette.cells[3]}">${litCells}</g>${glintSweep}`;
}

const PIXEL_SPRITES = {
  branch: [
    '333..333',
    '3.3..3.3',
    '333..333',
    '.3....3.',
    '.3..333.',
    '.3333...',
    '333.....',
    '3.3.....',
    '333.....',
  ],
  stack: [
    '...3...',
    '.33333.',
    '3333333',
    '..333..',
    '33...33',
    '..333..',
    '33...33',
    '..333..',
  ],
  stats: [
    '.....33',
    '.....33',
    '..33.33',
    '..33.33',
    '3.33.33',
    '3.33.33',
    '3.33.33',
  ],
  grid: [
    '33.33.33',
    '33.33.33',
    '........',
    '33.33.33',
    '33.33.33',
    '........',
    '33.33.33',
    '33.33.33',
  ],
  flame: [
    '...3...',
    '..33...',
    '..333.3',
    '.333333',
    '3333333',
    '333.333',
    '.3...3.',
    '..333..',
  ],
  folder: [
    '333.....',
    '33333333',
    '3......3',
    '33333333',
    '33333333',
    '33333333',
    '33333333',
  ],
  pin: [
    '..333..',
    '.3...3.',
    '3..3..3',
    '3..3..3',
    '.3...3.',
    '..3.3..',
    '...3...',
  ],
};

export function pixelSprite(name, x, y, unit, palette) {
  const rows = PIXEL_SPRITES[name] ?? PIXEL_SPRITES.folder;
  return rows
    .map((line, rowIdx) =>
      repeat(line.length, colIdx => {
        const ch = line[colIdx];
        if (ch === '.') return '';
        return rect(x + colIdx * unit, y + rowIdx * unit, unit, unit, palette.cells[Number(ch)], 0.45);
      })
    )
    .join('');
}

export function pixelTrail(x, y, palette, count = 9) {
  return repeat(count, i =>
    motion(square(x + i * 20, y, 14, palette.cells[Math.floor((4 * i) / (count - 1))], 2), i * 0.08)
  );
}
