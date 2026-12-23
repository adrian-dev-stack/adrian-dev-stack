import { pixelTrail } from './pixels.mjs';
import { brandIcon, fitFontSize, motion, rect, square } from './svg.mjs';

export function renderProjectsHeading({ text, p }) {
  const badge = motion(
    rect(37, 23, 215, 36, p.cells[0], 8) + text(54, 48, '05 // FEATURED', 21, p.cells[4]),
    0,
    'rise'
  );
  const body = badge + motion(text(37, 112, 'Current Projects', 42), 0.13, 'rise') + pixelTrail(1063, 75, p);
  return { w: 1280, h: 144, alt: 'Current Projects', body };
}

function wrapText(value, maxCols) {
  const lines = [];
  for (const word of String(value).trim().split(/\s+/)) {
    if (!lines.length || lines.at(-1).length + word.length >= maxCols) {
      lines.push(word);
    } else {
      lines[lines.length - 1] += ` ${word}`;
    }
  }
  return lines;
}

// Shared outer card border sliced across the top card (630x336) and two bottom
// button images (315x91 each) so GitHub can link every button independently.
function sharedCardOutline(palette, x, y, height) {
  return rect(x, y, 628, height, palette.bg, 22, ` stroke="${palette.border}" stroke-width="2"`);
}

export function renderProjectTopCard({ text, p }, item, logoBuffer) {
  const { name, badge, description, role, stack, status } = item;
  const badgeWidth = 24 + badge.length * 10.6;
  const contentX = 138;
  const rightEdge = 596;
  const badgeX = rightEdge - badgeWidth;
  const accent = p.cells[4];

  let body = '<defs><clipPath id="project-logo"><rect x="34" y="36" width="82" height="82" rx="15"/></clipPath></defs>';
  body += motion(
    `<g clip-path="url(#project-logo)">${square(34, 36, 82, '#0D1117', 15)}<image x="34" y="36" width="82" height="82" href="data:image/png;base64,${logoBuffer.toString('base64')}"/></g>`,
    0.05
  );

  body += motion(
    text(contentX, 65, name, fitFontSize(name, badgeX - contentX - 14, 27)) +
      rect(badgeX, 36, badgeWidth, 36, p.cells[0], 7, ` stroke="${p.cells[1]}" stroke-width="1.5"`) +
      text(badgeX + badgeWidth / 2, 60, badge, 17, accent, 'middle'),
    0.1,
    'rise'
  );

  const descriptionLines = wrapText(description, 37);
  if (descriptionLines.length > 4) {
    throw new Error(`Description for "${name}" exceeds 4 wrapped lines; shorten it in config.json.`);
  }
  descriptionLines.forEach((line, idx) => {
    body += motion(
      text(contentX, 105 + idx * 27, line, fitFontSize(line, rightEdge - contentX, 20), p.muted),
      0.2 + idx * 0.08,
      'rise'
    );
  });

  let metaY = 221;
  for (const [label, value] of [
    ['ROLE', role],
    ['STACK', stack],
    ['STATUS', status],
  ]) {
    const wrapped = wrapText(value, 33);
    const labelMarkup = text(contentX, metaY, label, 17, accent);
    const valueMarkup = wrapped
      .map((part, idx) => text(224, metaY + idx * 23, part, fitFontSize(part, rightEdge - 224, 18)))
      .join('');
    body += motion(labelMarkup + valueMarkup, 0.52 + (metaY - 221) * 0.003, 'rise');
    metaY += 35 + (wrapped.length - 1) * 23;
  }

  if (metaY > 349) {
    throw new Error(`Metadata (role/stack/status) for "${name}" overflows card height; shorten one field.`);
  }

  return {
    w: 630,
    h: 336,
    frame: sharedCardOutline(p, 1, 1, 370),
    body,
    alt: `${name} (${badge}) — ${description} Role: ${role}. Stack: ${stack}. Status: ${status}.`,
  };
}

const ACTION_ICONS = {
  game: 'M5 5h14l4 12-3 3-5-5H9l-5 5-3-3z M5 10h6 M8 7v6 M16 9h1 M18 12h1',
  file: 'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h6',
  tool: 'M14 4a6 6 0 0 0-6 8L2 18l4 4 6-6a6 6 0 0 0 8-7l-4 4-5-5z',
  open: 'M12 4H3v17h17v-9 M13 2h9v9 M22 2 10 14',
};

export function renderProjectActionButton({ p, text }, item, buttonIndex) {
  const { label, url } = item.actions[buttonIndex];
  const iconKind =
    buttonIndex === 0
      ? 'github'
      : /play/i.test(label)
        ? 'game'
        : /case study/i.test(label)
          ? 'file'
          : url
            ? 'open'
            : 'tool';

  const btnWidth = Math.min(272, Math.max(168, Math.ceil(label.length * 11.4 + 68)));
  const btnX = buttonIndex ? 9 : 306 - btnWidth;
  const ink = url ? p.ink : p.muted;
  const fill = url ? p.cells[0] : p.bg;
  const stroke = url ? p.cells[2] : p.border;
  const fontSize = fitFontSize(label, btnWidth - 54, 19);
  const contentStart = btnX + (btnWidth - label.length * fontSize * 0.6 - 33) / 2;

  const iconMarkup =
    iconKind === 'github'
      ? brandIcon('GitHub', contentStart, 17, 23, ink)
      : `<path transform="translate(${contentStart} 16)" d="${ACTION_ICONS[iconKind]}" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

  const body = motion(
    rect(btnX, 2, btnWidth, 54, fill, 11, ` stroke="${stroke}" stroke-width="1.5"`) +
      iconMarkup +
      text(contentStart + 33, 36, label, fontSize, ink),
    0.82 + buttonIndex * 0.11,
    'rise'
  );

  return {
    w: 315,
    h: 91,
    frame: sharedCardOutline(p, buttonIndex ? -314 : 1, -32, 122),
    body,
    alt: `${item.name} — ${label}${url ? '' : ' (unavailable)'}`,
  };
}
