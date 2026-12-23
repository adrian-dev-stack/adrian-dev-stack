const DAY_MS = 86_400_000;

function emptyRun() {
  return { count: 0, start: null, end: null };
}

export function computeStreaks(days) {
  const calendar = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let total = 0;
  let current = emptyRun();
  let longest = emptyRun();

  for (const { date, count } of calendar) {
    total += count;
    if (!count) continue;
    const consecutive = Boolean(current.end && Date.parse(date) - Date.parse(current.end) === DAY_MS);
    current = {
      count: consecutive ? current.count + 1 : 1,
      start: consecutive ? current.start : date,
      end: date,
    };
    if (current.count > longest.count) {
      longest = current;
    }
  }

  // Keep yesterday's streak alive until the latest calendar day passes without activity.
  if (calendar.length && current.end && Date.parse(calendar.at(-1).date) - Date.parse(current.end) > DAY_MS) {
    current = emptyRun();
  }

  return { total, current, longest };
}

// Allocate 100 waffle cells using largest-remainder rounding so percentages sum to 100%.
export function computeLanguageShares(languageMap, maxLanguages = 6) {
  const entries = Object.entries(languageMap ?? {})
    .filter(([, amount]) => Number.isFinite(amount) && amount > 0)
    .sort(([nameA, valA], [nameB, valB]) => valB - valA || nameA.localeCompare(nameB, 'en'));

  if (!entries.length) return [];

  if (entries.length > maxLanguages) {
    const tail = entries.splice(maxLanguages - 1);
    entries.push(['Other', tail.reduce((sum, [, val]) => sum + val, 0)]);
  }

  const total = entries.reduce((sum, [, val]) => sum + val, 0);
  const shares = entries.map(([name, val]) => {
    const exact = (100 * val) / total;
    const percent = Math.floor(exact);
    return { name, percent, remainder: exact - percent };
  });

  const leftover = 100 - shares.reduce((sum, item) => sum + item.percent, 0);
  const byRemainder = [...shares].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < leftover; i++) {
    byRemainder[i].percent += 1;
  }

  return shares
    .filter(item => item.percent > 0)
    .map(({ name, percent }) => ({ name, percent }));
}
