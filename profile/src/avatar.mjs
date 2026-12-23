import sharp from 'sharp';
import { motion, square } from './svg.mjs';

const GRID_SIDE = 40;
const TOTAL_CELLS = GRID_SIDE * GRID_SIDE;

export async function fetchGitHubAvatar(username, request = fetch) {
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username)) {
    throw new Error(`Invalid GitHub username for avatar: ${username}`);
  }
  const response = await request(`https://avatars.githubusercontent.com/${username}?s=512`, {
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`GitHub avatar returned HTTP ${response.status}.`);
  }
  const contentType = response.headers.get('content-type') ?? '';
  if (!/^image\/(png|jpeg|webp|gif|avif)\b/i.test(contentType)) {
    throw new Error(`Expected raster image for avatar, received: ${contentType}`);
  }
  return sharp(await response.arrayBuffer(), { limitInputPixels: 16_777_216 })
    .autoOrient()
    .resize(512, 512, { fit: 'contain', background: '#00000000' })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// Geometric fallback portrait used for the starter template or offline renders.
export function buildFallbackAvatarTones() {
  const tones = new Array(TOTAL_CELLS).fill(-1);
  const cx = (GRID_SIDE - 1) / 2;
  const cy = (GRID_SIDE - 1) / 2;

  for (let y = 0; y < GRID_SIDE; y++) {
    for (let x = 0; x < GRID_SIDE; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const idx = y * GRID_SIDE + x;

      // Outer badge ring
      if (dist <= 18.2 && dist >= 16.0) {
        tones[idx] = Math.round(3 + (1 - y / GRID_SIDE) * 2);
        continue;
      }
      if (dist > 18.2) continue;

      // Inner dark medallion fill
      tones[idx] = dist > 14.2 ? 1 : 0;

      // Stylized developer silhouette (head + shoulders)
      const headDist = Math.hypot(dx, y - 14.5);
      if (headDist <= 5.6) {
        const shading = Math.max(0, 1 - Math.hypot(dx + 1.5, y - 13) / 7.5);
        tones[idx] = Math.min(6, Math.max(3, Math.round(3 + shading * 3)));
      }
      const shoulderDist = Math.hypot(dx * 0.72, (y - 31) * 1.1);
      if (shoulderDist <= 8.8 && y >= 21.5) {
        const shading = Math.max(0, 1 - Math.abs(dx) / 14);
        tones[idx] = Math.min(5, Math.max(2, Math.round(2 + shading * 3)));
      }
    }
  }
  return tones;
}

function getNeighbors(index) {
  const result = [];
  const col = index % GRID_SIDE;
  if (col > 0) result.push(index - 1);
  if (col < GRID_SIDE - 1) result.push(index + 1);
  if (index >= GRID_SIDE) result.push(index - GRID_SIDE);
  if (index < TOTAL_CELLS - GRID_SIDE) result.push(index + GRID_SIDE);
  return result;
}

function detectUniformBackdrop(rawRgba) {
  const corners = [0, GRID_SIDE - 1, TOTAL_CELLS - GRID_SIDE, TOTAL_CELLS - 1];
  const closeColor = (a, b) =>
    [0, 1, 2, 3].every(channel => Math.abs(rawRgba[4 * a + channel] - rawRgba[4 * b + channel]) <= 9);
  const seed = corners.find(a => corners.filter(b => closeColor(a, b)).length >= 3);
  const masked = new Set();
  if (seed === undefined) return masked;

  const stack = [...corners];
  while (stack.length) {
    const current = stack.pop();
    if (masked.has(current) || !closeColor(seed, current)) continue;
    masked.add(current);
    stack.push(...getNeighbors(current));
  }
  return masked;
}

export async function quantizeAvatarToGrid(imageBuffer) {
  const raw = await sharp(imageBuffer)
    .resize(GRID_SIDE, GRID_SIDE, { fit: 'contain', background: '#00000000' })
    .toColourspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer();

  const backdrop = detectUniformBackdrop(raw);
  const luma = Array.from({ length: TOTAL_CELLS }, (_, i) => {
    if (backdrop.has(i) || raw[4 * i + 3] < 100) return null;
    return 0.299 * raw[4 * i] + 0.587 * raw[4 * i + 1] + 0.114 * raw[4 * i + 2];
  });

  const active = luma.filter(v => v !== null).sort((a, b) => a - b);
  if (!active.length) return buildFallbackAvatarTones();

  const low = active[Math.floor(active.length * 0.04)];
  const high = active[Math.floor(active.length * 0.98)];

  return luma.map((value, i) => {
    if (value === null) return -1;
    if (high - low < 1) return Math.round((value * 6) / 255);
    const adjacent = getNeighbors(i);
    const neighborhoodAvg = adjacent.reduce((sum, idx) => sum + (luma[idx] ?? value), 0) / adjacent.length;
    const sharpened = (value + 1.15 * (value - neighborhoodAvg) - low) / (high - low);
    return Math.round(6 * Math.max(0, Math.min(1, sharpened)) ** 1.1);
  });
}

export function renderAvatarGrid(tones, palette) {
  const diagonalWaves = Array(2 * GRID_SIDE - 1).fill('');
  tones.forEach((tone, idx) => {
    const x = idx % GRID_SIDE;
    const y = Math.floor(idx / GRID_SIDE);
    const fill = tone === -1 ? palette.cells[0] : palette.avatar[tone];
    diagonalWaves[x + y] += square(42 + x * 8.5, 40 + y * 8.5, 7.7, fill, 1.5);
  });
  const markup = diagonalWaves.map((cells, waveIdx) => motion(cells, 0.015 * waveIdx, 'rise')).join('');
  return `<g id="avatar-grid">${markup}</g>`;
}
