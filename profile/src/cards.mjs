import { renderAvatarGrid } from './avatar.mjs';
import { computeLanguageShares, computeStreaks } from './metrics.mjs';
import { pixelSprite, pixelTrail, renderNameMatrix } from './pixels.mjs';
import { brandIcon, fitFontSize, motion, rect, repeat, square } from './svg.mjs';

const formatNum = n => Number(n ?? 0).toLocaleString('en-US');

function sectionHeading({ text, p }, iconName, label) {
  return motion(pixelSprite(iconName, 38, 36, 4, p) + text(86, 61, label, 31), 0, 'rise');
}

function sampleBadge({ p, text }, isSample, cardWidth = 630) {
  return isSample ? text(cardWidth - 36, 59, 'Sample data', 20, p.muted, 'end') : '';
}

function truncate(value, maxChars) {
  const chars = [...String(value)];
  return chars.length > maxChars ? `${chars.slice(0, maxChars - 3).join('')}...` : String(value);
}

function formatShortDate(isoDate) {
  return new Date(isoDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatDateRange(start, end) {
  if (!start || !end) return 'No active days';
  if (start === end) return `${formatShortDate(start)}, ${start.slice(0, 4)}`;
  const startYear = start.slice(0, 4) === end.slice(0, 4) ? '' : `, ${start.slice(0, 4)}`;
  return `${formatShortDate(start)}${startYear} – ${formatShortDate(end)}, ${end.slice(0, 4)}`;
}

export function renderHeaderCard(canvas, config, avatarTones) {
  const { text, p } = canvas;
  const { name, username, location, role, portfolio } = config;
  const siteHost = portfolio ? new URL(portfolio).hostname : `github.com/${username}`;

  const body =
    renderAvatarGrid(avatarTones, p) +
    motion(text(423, 58, '>_', 28, p.cells[3]) + text(476, 58, `@${username}`, 25, p.muted), 0.12, 'rise') +
    pixelTrail(1053, 39, p) +
    renderNameMatrix(name, p) +
    motion(text(423, 331, role, fitFontSize(role, 810, 29)), 0.72, 'rise') +
    motion(
      pixelSprite('pin', 424, 356, 3.6, p) + text(464, 378, location, fitFontSize(location, 390, 24), p.muted),
      0.88,
      'rise'
    ) +
    motion(
      text(1191, 378, siteHost, fitFontSize(siteHost, 320, 21), p.cells[4], 'end') +
        `<path d="M1206 377l19-19m-15 0h15v15" fill="none" stroke="${p.cells[4]}" stroke-width="3"/>`,
      0.94,
      'rise'
    );

  return {
    w: 1280,
    h: 420,
    alt: `${name} (@${username}) — ${role} · ${location} · Visit portfolio`,
    body,
  };
}

export function renderRecentCommitsCard(canvas, { username, timeZone }, commits) {
  const { text, p } = canvas;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: timeZone || 'UTC',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'shortOffset',
  });

  const heading =
    sectionHeading(canvas, 'branch', 'Recent commits') +
    text(1240, 59, '$ git log --all --graph', 22, p.muted, 'end');

  if (!commits.length) {
    return {
      w: 1280,
      h: 163,
      alt: 'No public commits yet',
      body: heading + text(38, 125, 'No public commits yet.', 23, p.muted),
    };
  }

  let trunkLines = '';
  let commitNodes = '';
  const altEntries = [];

  commits.forEach(({ sha, repo, branch, message, date }, index) => {
    const y = 115 + index * 82;
    const delay = 0.12 + index * 0.23;
    const timestamp = formatter.format(new Date(date)).replace(',', '');
    const prefix = `${username.toLowerCase()}/`;
    const shortRepo = repo.toLowerCase().startsWith(prefix) ? repo.split('/')[1] : repo;
    const repoLabel = truncate(branch ? `${shortRepo} / ${branch}` : shortRepo, 51);

    if (index > 0) {
      trunkLines += motion(rect(50, y - 82, 4, 82, p.cells[2]), delay - 0.19, 'draw');
    }

    const nodeMarker =
      index === 0
        ? square(40, y - 12, 24, p.cells[3], 4) + square(47, y - 5, 10, p.bg, 1)
        : square(43, y - 9, 18, p.cells[2], 3);

    commitNodes +=
      motion(nodeMarker, delay) +
      motion(
        text(86, y + 8, sha.slice(0, 7), 24, p.cells[4]) +
          text(218, y + 8, repoLabel, fitFontSize(repoLabel, 692, 23)) +
          text(1240, y + 8, timestamp, 20, p.muted, 'end') +
          text(218, y + 40, truncate(message, 76), 22, p.muted),
        delay,
        'rise'
      );

    altEntries.push(`${sha.slice(0, 7)} ${repoLabel} — ${message} (${timestamp})`);
  });

  return {
    w: 1280,
    h: 112 + commits.length * 82,
    alt: `Recent public commits — ${altEntries.join('. ')}`,
    body: heading + trunkLines + commitNodes,
  };
}

export function renderStackCard(canvas, { stack }) {
  if (!Array.isArray(stack) || !stack.length || stack.length > 16) {
    throw new Error('Configure between 1 and 16 tools in config.json "stack".');
  }

  const { text, p } = canvas;
  const columns = Math.min(stack.length, 8);
  const step = Math.min(203, Math.floor(1218 / columns));
  const tile = step - 14;

  const tiles = stack
    .map((toolName, index) => {
      const row = Math.floor(index / columns);
      const itemsInRow = Math.min(columns, stack.length - row * columns);
      const x = (1280 - itemsInRow * step + 14) / 2 + (index % columns) * step;
      const y = 94 + row * step;
      const iconSize = Math.round(tile * 0.39);
      const labelSize = fitFontSize(toolName, tile - 12, Math.round(tile * 0.14));

      return motion(
        rect(x, y, tile, tile, p.cells[0], 16) +
          brandIcon(toolName, x + (tile - iconSize) / 2, y + Math.round(tile * 0.17), iconSize, p.ink) +
          text(x + tile / 2, y + Math.round(tile * 0.813), toolName, labelSize, p.ink, 'middle'),
        0.08 + index * 0.098,
        'flip'
      );
    })
    .join('');

  return {
    w: 1280,
    h: 118 + Math.ceil(stack.length / columns) * step,
    alt: `Tools — ${stack.join(', ')}`,
    body: sectionHeading(canvas, 'stack', 'Tech stack') + pixelTrail(1063, 40, p) + tiles,
  };
}

export function renderStatsCard(canvas, data, isSample) {
  const { p, text } = canvas;
  const metrics = [
    ['Commits', data.commits],
    ['PRs', data.prs],
    ['Issues', data.issues],
    ['Stars', data.stars],
    ['Repos', data.repos],
  ];
  const maxLog = Math.log1p(Math.max(...metrics.map(([, val]) => val))) || 1;
  let body = sectionHeading(canvas, 'stats', 'GitHub stats') + sampleBadge(canvas, isSample);

  metrics.forEach(([label, value], colIdx) => {
    const centerX = 91 + colIdx * 112;
    const rows = Math.ceil((Math.log1p(value) / maxLog) * 10);

    body += repeat(rows, row =>
      repeat(4, subCol => {
        const shade = row >= rows - 1 ? 4 : row >= rows * 0.46 ? 3 : 2;
        return motion(
          square(centerX - 39 + 20 * subCol, 310 - row * 20, 17, p.cells[shade], 3),
          0.08 + colIdx * 0.12 + row * 0.081 + subCol * 0.026,
          'drop'
        );
      })
    );

    const formatted = formatNum(value);
    body +=
      motion(
        text(centerX, 315 - rows * 20, formatted, fitFontSize(formatted, 108, 27), p.ink, 'middle'),
        0.1 + colIdx * 0.12 + rows * 0.081,
        'rise'
      ) + text(centerX, 365, label, 21, p.muted, 'middle');
  });

  const summary = metrics.map(([label, val]) => `${label} ${formatNum(val)}`).join(', ');
  return {
    w: 630,
    h: 405,
    alt: `${summary}. Commits, PRs and issues cover the past year. Stars and repos cover public repositories.`,
    body,
  };
}

export function renderLanguagesCard(canvas, data, isSample, languageFocus) {
  const { p, text } = canvas;
  const shares = computeLanguageShares(languageFocus ?? data.languages);
  const swatchColors = [p.cells[3], p.cells[4], p.cells[2], p.cells[1], p.muted, p.ink];
  const waffleCells = shares.flatMap(({ percent }, i) => Array(percent).fill(swatchColors[i]));

  let body =
    sectionHeading(canvas, 'grid', 'Languages') +
    (languageFocus
      ? text(594, 59, 'Focus estimate', 20, p.muted, 'end')
      : sampleBadge(canvas, isSample));

  body += repeat(100, i =>
    motion(
      square(38 + (i % 10) * 26, 110 + Math.floor(i / 10) * 26, 22, waffleCells[i] ?? p.cells[0], 4),
      0.05 + i * 0.015
    )
  );

  if (!shares.length) {
    body += text(334, 241, 'No language data', 23, p.muted);
  }

  shares.forEach(({ name, percent }, i) => {
    const y = 245 + (i - (shares.length - 1) / 2) * 45;
    body += motion(
      square(328, y - 16, 17, swatchColors[i], 3) +
        text(359, y, name, fitFontSize(name, 169, 22)) +
        text(594, y, `${percent}%`, 22, p.ink, 'end'),
      0.2 + i * 0.16,
      'rise'
    );
  });

  const prefix = languageFocus ? 'Estimated personal language focus' : 'Languages by repository bytes';
  const breakdown = shares.map(s => `${s.name} ${s.percent}%`).join(', ') || 'No language data';
  return {
    w: 630,
    h: 405,
    alt: `${prefix} — ${breakdown}`,
    body,
  };
}

export function renderStreakCard(canvas, data, isSample) {
  const { p, text } = canvas;
  const days = [...data.days].sort((a, b) => a.date.localeCompare(b.date));
  const { total: summedTotal, current, longest } = computeStreaks(days);
  const total = data.totalContributions ?? summedTotal;
  const firstDate = days[0].date;
  const lastDate = days.at(-1).date;
  const firstWeekday = new Date(firstDate).getUTCDay();
  const slotOf = date => firstWeekday + (Date.parse(date) - Date.parse(firstDate)) / 86_400_000;
  const totalWeeks = Math.floor(slotOf(lastDate) / 7) + 1;
  const colStep = Math.min(15.5, 815 / totalWeeks);

  let body =
    sectionHeading(canvas, 'flame', 'Contribution streak') +
    (isSample ? sampleBadge(canvas, true, 1280) : text(1240, 59, 'GitHub · Last year', 21, p.muted, 'end'));

  body += `<style>@media (prefers-reduced-motion:no-preference){
.day-flash{animation:day-highlight 12s ease-out calc(var(--d) - var(--phase)) infinite both}
}@keyframes day-highlight{0%,7%,100%{opacity:0}1.5%,3%{opacity:1}}</style>`;

  const monthMarkers = [];
  days.forEach(({ date, count, level }, idx) => {
    const slot = slotOf(date);
    const col = Math.floor(slot / 7);
    const row = slot % 7;
    const x = 87 + Math.round(colStep * col);
    const y = 160 + row * 16;

    if (idx === 0 || row === 0) {
      const monthKey = date.slice(0, 7);
      if (monthMarkers.at(-1)?.month !== monthKey) {
        monthMarkers.push({ month: monthKey, col, x });
      }
    }

    const cell = rect(x, y, 13, 13, p.cells[level], 2.5, ` data-date="${date}" data-level="${level}"`);
    body += motion(cell, 0.01 * col + 0.022 * row);

    if (count > 0 && longest.count > 0 && date >= longest.start && date <= longest.end) {
      const offsetDays = (Date.parse(date) - Date.parse(longest.start)) / 86_400_000;
      const delay = (0.92 + (1.45 * offsetDays) / longest.count).toFixed(3);
      body += rect(
        x,
        y,
        13,
        13,
        p.cells[4],
        2.5,
        ` class="day-flash" opacity="0" style="--d:${delay}s" stroke="${p.ink}" stroke-width="1.25"`
      );
    }
  });

  monthMarkers.forEach(({ month, x, col }, idx) => {
    if ((monthMarkers[idx + 1]?.col ?? totalWeeks) - col < 3) return;
    const monthName = new Date(`${month}-01`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    body += text(x, 142, monthName, 16, p.muted);
  });

  for (const [rowIdx, label] of [
    [1, 'Mon'],
    [3, 'Wed'],
    [5, 'Fri'],
  ]) {
    body += text(37, 172 + rowIdx * 16, label, 18, p.muted);
  }

  body +=
    text(38, 319, 'Contributions in the last year', 18, p.muted) +
    text(669, 319, 'Less', 18, p.muted) +
    repeat(5, i => square(727 + i * 21, 305, 16, p.cells[i])) +
    text(843, 319, 'More', 18, p.muted) +
    rect(926, 93, 2, 255, p.border);

  const summaryBlocks = [
    ['Contributions', formatNum(total), formatDateRange(firstDate, lastDate)],
    [
      'Current streak',
      `${current.count}d`,
      current.count ? formatDateRange(current.start, current.end) : 'No current streak',
    ],
    ['Longest streak', `${longest.count}d`, formatDateRange(longest.start, longest.end)],
  ];

  summaryBlocks.forEach(([label, value, dateSpan], idx) => {
    const y = 121 + idx * 94;
    body += motion(
      text(958, y, label, 22) +
        text(1240, y, value, fitFontSize(value, 104, 28), p.cells[4], 'end') +
        text(958, y + 32, dateSpan, fitFontSize(dateSpan, 287, 18), p.muted),
      0.4 + 0.36 * idx,
      'rise'
    );
  });

  return {
    w: 1280,
    h: 387,
    alt: summaryBlocks.map(([label, val, span]) => `${label} ${val} (${span})`).join('. '),
    body,
  };
}

export function renderSocialLinkCard(canvas, { name }) {
  const { p, text } = canvas;
  const size = fitFontSize(name, 196, 27);
  const startX = (300 - name.length * size * 0.6 - 56) / 2;

  return {
    w: 300,
    h: 100,
    alt: name,
    body:
      motion(brandIcon(name, startX, 31, 38, p.cells[4]), 0.08, 'flip') +
      motion(text(startX + 56, 60, name, size), 0.21, 'rise'),
  };
}

export function renderFooterCard(canvas) {
  const { p, text } = canvas;
  return {
    w: 1280,
    h: 109,
    alt: 'git push origin main — Everything up-to-date',
    body:
      motion(text(39, 64, '$', 26, p.cells[3]) + text(73, 64, 'git push origin main', 24), 0.08, 'rise') +
      repeat(25, i =>
        motion(square(397 + i * 19, 47, 15, p.cells[2 + Math.floor(i / 10)], 3), 0.28 + i * 0.048)
      ) +
      motion(text(1241, 64, 'Everything up-to-date', 25, p.ink, 'end'), 1.58, 'rise'),
  };
}
