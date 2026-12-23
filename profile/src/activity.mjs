const MAX_COMMITS = 6;
const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;
const SHA_PATTERN = /^[\da-f]{40}$/i;

const isPublicRepo = repo =>
  repo?.private === false && (!repo.visibility || repo.visibility === 'public');

const isBotActor = actor =>
  actor?.type === 'Bot' || /\[bot\]$/i.test(actor?.login ?? actor?.name ?? '');

function isAutomatedProfileCommit(repoFullName, ownerLower, headline) {
  return (
    repoFullName.toLowerCase() === `${ownerLower}/${ownerLower}` &&
    /^chore:\s*refresh profile cards$/i.test(headline)
  );
}

export function mergeRecentCommits(...sources) {
  const bySha = new Map();
  for (const commit of sources.flat()) {
    if (commit?.sha && !bySha.has(commit.sha)) {
      bySha.set(commit.sha, commit);
    }
  }
  return [...bySha.values()]
    .sort((a, b) => b.date.localeCompare(a.date) || a.sha.localeCompare(b.sha))
    .slice(0, MAX_COMMITS);
}

export function extractBranchCommits(username, repo, branches) {
  const ownerLower = username.toLowerCase();
  const commits = [];

  for (const branch of branches ?? []) {
    for (const node of branch.target?.history?.nodes ?? []) {
      const { oid: sha, author, committer, committedDate, messageHeadline } = node;
      if (repo.isFork && author?.user?.login?.toLowerCase() !== ownerLower) continue;
      if ([author, committer, author?.user, committer?.user].some(isBotActor)) continue;
      const message = String(messageHeadline ?? '')
        .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
        .trim();
      if (!message || isAutomatedProfileCommit(repo.nameWithOwner, ownerLower, message)) continue;
      commits.push({
        sha,
        repo: repo.nameWithOwner,
        message,
        date: new Date(committedDate).toISOString(),
        branch: branch.name,
      });
    }
  }

  return mergeRecentCommits(commits);
}

export async function fetchRecentActivity(username, token = '', request = fetch) {
  const ownerLower = username.toLowerCase();
  const isOwner = user => user?.login?.toLowerCase() === ownerLower;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'github-profile-readme-renderer',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  async function apiGet(path, optional = false) {
    const response = await request(`https://api.github.com/${path}`, {
      headers,
      signal: AbortSignal.timeout(15000),
    });
    if (optional && [403, 404, 409, 422].includes(response.status)) return null;
    if (!response.ok) throw new Error(`GitHub activity API returned HTTP ${response.status}.`);
    return response.json();
  }

  const collected = new Map();
  const repoVisibility = new Map();

  function record(item, repo, branch = null) {
    const { sha, author, committer, commit } = item;
    if (!SHA_PATTERN.test(sha) || !REPO_PATTERN.test(repo) || (!branch && !isOwner(author))) return;
    if ([author, committer, commit?.author, commit?.committer].some(isBotActor)) return;
    const message = String(commit?.message ?? '')
      .split(/[\r\n]/, 1)[0]
      .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
      .trim();
    if (!message || !Number.isFinite(Date.parse(commit?.committer?.date))) return;
    if (isAutomatedProfileCommit(repo, ownerLower, message)) return;

    collected.set(sha, {
      sha,
      repo,
      message,
      date: new Date(commit.committer.date).toISOString(),
      branch,
    });
  }

  const query = encodeURIComponent(`author:${username} is:public`);
  for (let page = 1; page <= 5 && collected.size < MAX_COMMITS; page++) {
    const search = await apiGet(
      `search/commits?q=${query}&sort=committer-date&order=desc&per_page=100&page=${page}`
    );
    for (const item of search.items ?? []) {
      if (!isPublicRepo(item.repository)) continue;
      const fullName = item.repository.full_name;
      repoVisibility.set(fullName, true);
      record(item, fullName);
    }
    if (page * 100 >= (search.total_count ?? 0) || !(search.items?.length)) break;
  }

  const topLatest = () =>
    [...collected.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_COMMITS);

  const publicEvents = await apiGet(
    `users/${encodeURIComponent(username)}/events/public?per_page=100`,
    true
  );

  let lookups = 0;
  const visitedHeads = new Set();
  for (const event of publicEvents ?? []) {
    if (event.type !== 'PushEvent' || event.public !== true || !isOwner(event.actor)) continue;
    const repo = event.repo?.name;
    const { ref, head } = event.payload ?? {};
    if (!REPO_PATTERN.test(repo ?? '') || !ref?.startsWith('refs/heads/') || !SHA_PATTERN.test(head ?? '')) {
      continue;
    }
    if (visitedHeads.has(head)) continue;
    visitedHeads.add(head);

    const branch = ref.slice('refs/heads/'.length);
    if (collected.has(head)) {
      if (collected.get(head).repo === repo) collected.get(head).branch = branch;
      continue;
    }
    if (collected.size >= MAX_COMMITS && Date.parse(event.created_at) < Date.parse(topLatest().at(-1).date)) {
      continue;
    }
    if (lookups++ >= 12) continue;

    if (!repoVisibility.has(repo)) {
      repoVisibility.set(repo, isPublicRepo(await apiGet(`repos/${repo}`, true)));
    }
    if (!repoVisibility.get(repo)) continue;

    const commitDetail = await apiGet(`repos/${repo}/commits/${head}`, true);
    if (commitDetail?.sha === head) record(commitDetail, repo, branch);
  }

  return topLatest();
}
