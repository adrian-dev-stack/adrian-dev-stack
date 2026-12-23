import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { extractBranchCommits, fetchRecentActivity, mergeRecentCommits } from './activity.mjs';
import { fetchGitHubAvatar } from './avatar.mjs';

const PAGE_INFO = 'pageInfo { hasNextPage endCursor }';
const LANG_FIELDS = `edges { size node { name } } ${PAGE_INFO}`;
const BRANCH_FIELDS = `
  ${PAGE_INFO}
  nodes {
    name
    target {
      ... on Commit {
        history(first: 8) {
          nodes {
            oid
            messageHeadline
            committedDate
            author { name user { login } }
            committer { name user { login } }
          }
        }
      }
    }
  }`;

const PROFILE_QUERY = `
  query Profile($login: String!, $after: String, $first: Boolean!) {
    user(login: $login) {
      followers @include(if: $first) { totalCount }
      contributionsCollection @include(if: $first) {
        totalCommitContributions
        restrictedContributionsCount
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
      repositories(first: 50, after: $after, privacy: PUBLIC, ownerAffiliations: [OWNER]) {
        ${PAGE_INFO}
        nodes {
          id
          nameWithOwner
          isFork
          refs(first: 20, refPrefix: "refs/heads/") { ${BRANCH_FIELDS} }
          stargazerCount
          languages(first: 100) { ${LANG_FIELDS} }
        }
      }
    }
  }`;

const MORE_BRANCHES_QUERY = `
  query MoreBranches($id: ID!, $after: String!) {
    node(id: $id) {
      ... on Repository {
        refs(first: 20, after: $after, refPrefix: "refs/heads/") { ${BRANCH_FIELDS} }
      }
    }
  }`;

const MORE_LANGUAGES_QUERY = `
  query MoreLanguages($id: ID!, $after: String!) {
    node(id: $id) {
      ... on Repository {
        languages(first: 100, after: $after) { ${LANG_FIELDS} }
      }
    }
  }`;

const LEVEL_NAMES = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

function nextCursor({ hasNextPage, endCursor }) {
  if (hasNextPage && !endCursor) throw new Error('GitHub GraphQL omitted a pagination cursor.');
  return hasNextPage ? endCursor : null;
}

export async function fetchGitHubProfile(username, token, request = fetch) {
  async function graphql(query, variables) {
    const response = await request('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'github-profile-readme-renderer',
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`GitHub GraphQL returned HTTP ${response.status}.`);
    const { data, errors } = await response.json();
    if (errors?.length) throw new Error(errors.map(e => e.message).join('\n'));
    return data;
  }

  const languageTotals = new Map();
  let recent = [];
  let stars = 0;
  let repos = 0;
  let after = null;
  let contributions;
  let followers = 0;

  do {
    const { user } = await graphql(PROFILE_QUERY, { login: username, after, first: !after });
    if (!user) throw new Error(`GitHub user "${username}" was not found.`);

    if (!after) {
      contributions = user.contributionsCollection;
      followers = user.followers.totalCount;
    }

    for (const repo of user.repositories.nodes) {
      stars += repo.stargazerCount;
      repos += 1;

      let refs = repo.refs;
      while (refs) {
        recent = mergeRecentCommits(recent, extractBranchCommits(username, repo, refs.nodes));
        const cursor = nextCursor(refs.pageInfo);
        if (!cursor) break;
        const { node } = await graphql(MORE_BRANCHES_QUERY, { id: repo.id, after: cursor });
        refs = node.refs;
      }

      let langConn = repo.languages;
      while (langConn) {
        for (const { node, size } of langConn.edges) {
          languageTotals.set(node.name, (languageTotals.get(node.name) ?? 0) + size);
        }
        const cursor = nextCursor(langConn.pageInfo);
        if (!cursor) break;
        const { node } = await graphql(MORE_LANGUAGES_QUERY, { id: repo.id, after: cursor });
        langConn = node.languages;
      }
    }

    after = nextCursor(user.repositories.pageInfo);
  } while (after);

  const days = contributions.contributionCalendar.weeks.flatMap(week =>
    week.contributionDays.map(({ date, contributionCount, contributionLevel }) => {
      const level = LEVEL_NAMES.indexOf(contributionLevel);
      if (level < 0) throw new Error(`Unexpected contribution level: ${contributionLevel}`);
      return { date, count: contributionCount, level };
    })
  );

  return {
    username,
    totalContributions: contributions.contributionCalendar.totalContributions,
    commits: contributions.totalCommitContributions + (contributions.restrictedContributionsCount ?? 0),
    prs: contributions.totalPullRequestContributions,
    issues: contributions.totalIssueContributions,
    stars,
    repos,
    followers,
    languages: Object.fromEntries(languageTotals),
    days,
    recent,
  };
}

// Public fallback when running locally without GITHUB_TOKEN.
export async function fetchPublicProfile(username, request = fetch) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'github-profile-readme-renderer',
  };
  const apiJson = async path => {
    const res = await request(`https://api.github.com/${path}`, {
      headers,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`GitHub REST ${path} returned HTTP ${res.status}.`);
    return res.json();
  };

  const [user, reposList, contribHtml, prSearch, issueSearch] = await Promise.all([
    apiJson(`users/${encodeURIComponent(username)}`),
    apiJson(`users/${encodeURIComponent(username)}/repos?per_page=100&type=owner`),
    request(`https://github.com/users/${encodeURIComponent(username)}/contributions`, {
      headers: { 'User-Agent': 'github-profile-readme-renderer' },
      signal: AbortSignal.timeout(15000),
    }).then(r => {
      if (!r.ok) throw new Error(`GitHub contributions page returned HTTP ${r.status}.`);
      return r.text();
    }),
    apiJson(`search/issues?q=${encodeURIComponent(`author:${username} type:pr is:public`)}&per_page=1`).catch(
      () => ({ total_count: 0 })
    ),
    apiJson(`search/issues?q=${encodeURIComponent(`author:${username} type:issue is:public`)}&per_page=1`).catch(
      () => ({ total_count: 0 })
    ),
  ]);

  // Parse public contribution calendar cells and exact per-day tooltip counts.
  const tooltipCounts = new Map();
  for (const match of contribHtml.matchAll(/for="(contribution-day-component-\d+-\d+)"[^>]*>([^<]+)</g)) {
    const numMatch = /^(\d+)\s+contribution/i.exec(match[2].trim());
    tooltipCounts.set(match[1], numMatch ? Number(numMatch[1]) : 0);
  }

  const days = [];
  for (const tag of contribHtml.matchAll(/<td\b[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g)) {
    const raw = tag[0];
    const date = tag[1];
    const levelMatch = /data-level="(\d)"/.exec(raw);
    const idMatch = /id="(contribution-day-component-\d+-\d+)"/.exec(raw);
    const level = levelMatch ? Number(levelMatch[1]) : 0;
    const count = idMatch && tooltipCounts.has(idMatch[1]) ? tooltipCounts.get(idMatch[1]) : level;
    days.push({ date, count, level });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  const totalMatch = /([\d,]+)\s+contributions?\s+in the last year/i.exec(contribHtml);
  const totalContributions = totalMatch
    ? Number(totalMatch[1].replaceAll(',', ''))
    : days.reduce((sum, d) => sum + d.count, 0);

  const languageTotals = new Map();
  let stars = 0;
  for (const repo of reposList) {
    stars += repo.stargazers_count ?? 0;
    try {
      const langs = await apiJson(`repos/${repo.full_name}/languages`);
      for (const [lang, bytes] of Object.entries(langs)) {
        languageTotals.set(lang, (languageTotals.get(lang) ?? 0) + bytes);
      }
    } catch {
      // Skip language errors for empty/unavailable repos.
    }
  }

  // Approximate last-year commit count from contribution total minus PRs/issues when GraphQL is unavailable.
  const prs = prSearch.total_count ?? 0;
  const issues = issueSearch.total_count ?? 0;
  const commits = Math.max(0, totalContributions - prs - issues);

  return {
    username,
    totalContributions,
    commits,
    prs,
    issues,
    stars,
    repos: reposList.length,
    followers: user.followers ?? 0,
    languages: Object.fromEntries(languageTotals),
    days,
    recent: [],
  };
}

async function main() {
  const config = JSON.parse(await readFile(new URL('../config.json', import.meta.url), 'utf8'));
  const { username } = config;
  if (!username || username === 'your-username') {
    console.log('Template placeholder username detected. Update profile/config.json before fetching live stats.');
    return;
  }

  const token = process.env.GITHUB_TOKEN?.trim() || '';
  const [profile, avatarBuf, eventCommits] = await Promise.all([
    token ? fetchGitHubProfile(username, token) : fetchPublicProfile(username),
    fetchGitHubAvatar(username),
    fetchRecentActivity(username, token),
  ]);

  profile.recent = mergeRecentCommits(profile.recent, eventCommits);
  profile.avatar = avatarBuf.toString('base64');

  const dataDir = new URL('../data/', import.meta.url);
  await mkdir(dataDir, { recursive: true });
  const tempFile = new URL(`github-${process.pid}.tmp`, dataDir);
  await writeFile(tempFile, `${JSON.stringify(profile, null, 2)}\n`);
  await rename(tempFile, new URL('github.json', dataDir));

  console.log(
    `Fetched ${profile.days.length} calendar days (${profile.totalContributions} contributions) and ${profile.repos} public repos for @${username}${token ? '' : ' (public API)'}.`
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main();
}
