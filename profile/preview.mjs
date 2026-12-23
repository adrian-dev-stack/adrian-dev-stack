import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

async function buildPreviewPage() {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const panels = ['light', 'dark']
    .map(mode => {
      const forced = readme.replaceAll('(prefers-color-scheme: dark)', mode === 'dark' ? 'all' : 'not all');
      return `<section id="${mode}"><article>${forced}</article></section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Profile README Preview · Light &amp; Dark</title>
<style>
  *{box-sizing:border-box}
  html{scroll-padding-top:60px}
  body{margin:0;background:#e6e9ee;font:14px system-ui,sans-serif;color:#24292f}
  nav{position:sticky;top:0;z-index:10;display:flex;align-items:center;justify-content:center;gap:22px;min-height:52px;background:#fff;border-bottom:1px solid #d1d9e0}
  nav a{color:#0969da;text-decoration:none;padding:10px}
  nav a:hover{text-decoration:underline}
  main{display:grid;grid-template-columns:minmax(0,896px);gap:20px;justify-content:center;padding:20px}
  section{background:#ffffff;border:1px solid #d1d9e0;border-radius:8px;padding:32px;min-width:0}
  #dark{background:#0d1117;border-color:#3d444d;color:#f0f6fc}
  article{font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  p{margin:0 0 16px}
  p:last-child{margin-bottom:0}
  img{max-width:100%;vertical-align:middle}
  a{text-decoration:none}
  @media(min-width:1852px){main{grid-template-columns:repeat(2,896px)}}
  @media(max-width:680px){main{padding:6px}section{padding:10px}nav{gap:10px}p{margin-bottom:8px}}
</style>
</head>
<body>
<nav><strong>GitHub Profile README Preview</strong><a href="#light">Light</a><a href="#dark">Dark</a></nav>
<main>${panels}</main>
</body>
</html>`;
}

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  try {
    const svgMatch = /^\/profile\/cards\/([a-z0-9-]+\.svg)$/.exec(pathname);
    if (!svgMatch && pathname !== '/') {
      res.writeHead(404).end('Not found');
      return;
    }
    const body = svgMatch
      ? await readFile(new URL(`cards/${svgMatch[1]}`, import.meta.url))
      : await buildPreviewPage();
    res.writeHead(200, {
      'Content-Type': svgMatch ? 'image/svg+xml' : 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; font-src data:",
    });
    res.end(body);
  } catch (err) {
    res.writeHead(err.code === 'ENOENT' ? 404 : 500).end('Run npm run render first.');
  }
});

const port = Number(process.env.PORT || 4173);
server.listen(port, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${server.address().port}/`);
});
