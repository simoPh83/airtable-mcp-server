/**
 * Public pages served by the Worker, including the URLs required for Airtable
 * OAuth use outside development.
 */

const BRAND = "Langham Estate";
const UPDATED = "23 December 2026";
const SERVICE = "Furniture Library Connector";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;0,9..144,700;0,9..144,800;0,9..144,900;1,9..144,500;1,9..144,600;1,9..144,700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap";

const STYLES = `
:root{
  --bg:#f4ede0; --surface:#e9e0cd; --line:rgba(22,17,6,.14); --line-strong:rgba(22,17,6,.26);
  --ink:#161106; --muted:rgba(22,17,6,.66);
  --accent:#e0a24a; --accent-deep:#b87a32; --accent-fg:#161106; --accent-2:#d64321;
  --accent-wash:rgba(224,162,74,.14);
  --panel-bg:#161106; --panel-fg:#f4ede0; --term-bg:#0c0a06;
  --header-bg:rgba(244,237,224,.85);
}
@media (prefers-color-scheme:dark){
  :root:not([data-theme="light"]){
    --bg:#0c0d0a; --surface:#15170f; --line:rgba(238,241,227,.16); --line-strong:rgba(238,241,227,.28);
    --ink:#eef1e3; --muted:rgba(238,241,227,.72);
    --accent:#c6f24e; --accent-deep:#a9d63a; --accent-fg:#0c0d0a; --accent-2:#ff6a3d;
    --accent-wash:rgba(198,242,78,.12);
    --panel-bg:#14160f; --panel-fg:#eef1e3; --term-bg:#070804;
    --header-bg:rgba(12,13,10,.85);
  }
}
:root[data-theme="dark"]{
  --bg:#0c0d0a; --surface:#15170f; --line:rgba(238,241,227,.16); --line-strong:rgba(238,241,227,.28);
  --ink:#eef1e3; --muted:rgba(238,241,227,.72);
  --accent:#c6f24e; --accent-deep:#a9d63a; --accent-fg:#0c0d0a; --accent-2:#ff6a3d;
  --accent-wash:rgba(198,242,78,.12);
  --panel-bg:#14160f; --panel-fg:#eef1e3; --term-bg:#070804;
  --header-bg:rgba(12,13,10,.85);
}

*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0; background:var(--bg); color:var(--ink);
  font:400 16px/1.68 "Inter",system-ui,-apple-system,"Segoe UI",sans-serif;
  -webkit-font-smoothing:antialiased;
}

.topbar{
  position:sticky; top:0; z-index:10;
  background:var(--header-bg); backdrop-filter:saturate(140%) blur(10px);
  border-bottom:1px solid var(--line);
}
.topbar-in{
  max-width:46rem; margin:0 auto; padding:.85rem 1.25rem;
  display:flex; align-items:baseline; gap:.65rem; flex-wrap:wrap;
}
.wordmark{
  font-family:"Fraunces",Georgia,serif; font-optical-sizing:auto;
  font-weight:800; font-size:1.12rem; letter-spacing:-.015em;
  color:var(--ink); text-decoration:none;
}
.wordmark:hover{color:var(--accent-deep)}
.crumb{
  font-family:"JetBrains Mono",ui-monospace,monospace;
  font-size:.74rem; letter-spacing:.06em; text-transform:uppercase; color:var(--muted);
}

.wrap{max-width:46rem; margin:0 auto; padding:3.25rem 1.25rem 5rem}

h1{
  font-family:"Fraunces",Georgia,serif; font-optical-sizing:auto;
  font-weight:700; font-size:clamp(2rem,1.5rem+2.2vw,2.7rem); line-height:1.1;
  letter-spacing:-.02em; margin:0 0 .5rem; text-wrap:balance;
}
h2{
  font-family:"Fraunces",Georgia,serif; font-optical-sizing:auto;
  font-weight:600; font-size:1.3rem; line-height:1.25; letter-spacing:-.01em;
  margin:2.4rem 0 .5rem; text-wrap:balance;
}
h3{font-weight:600; font-size:1rem; margin:1.6rem 0 .35rem}
p,li{margin:.65rem 0}
.lede{color:var(--muted); font-size:1.05rem; margin:0 0 2rem; max-width:36rem}
ul{padding-left:1.15rem}
li{margin:.4rem 0}
a{color:var(--accent-deep); text-underline-offset:.18em}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) a{color:var(--accent)}}
:root[data-theme="dark"] a{color:var(--accent)}
a:focus-visible{outline:2px solid var(--accent); outline-offset:3px; border-radius:3px}

code{
  font-family:"JetBrains Mono",ui-monospace,monospace; font-size:.87em;
  background:var(--surface); border:1px solid var(--line); border-radius:5px;
  padding:.1em .38em; overflow-wrap:anywhere;
}
.callout{
  background:var(--surface); border:1px solid var(--line);
  border-left:3px solid var(--accent); border-radius:0 12px 12px 0;
  padding:1.1rem 1.25rem; margin:1.75rem 0;
}
.callout p{margin:.35rem 0}
.callout .label{
  font-family:"JetBrains Mono",ui-monospace,monospace;
  font-size:.7rem; letter-spacing:.11em; text-transform:uppercase; color:var(--muted);
  display:block; margin-bottom:.4rem;
}
.url{
  font-family:"JetBrains Mono",ui-monospace,monospace; font-size:.92rem;
  color:var(--ink); user-select:all; overflow-wrap:anywhere; display:block;
}
.steps{list-style:none; padding:0; counter-reset:s}
.steps li{
  counter-increment:s; position:relative; padding-left:2.1rem; margin:.85rem 0;
}
.steps li::before{
  content:counter(s); position:absolute; left:0; top:.05rem;
  font-family:"JetBrains Mono",ui-monospace,monospace; font-size:.72rem; font-weight:600;
  width:1.5rem; height:1.5rem; display:grid; place-items:center;
  background:var(--accent-wash); color:var(--accent-deep); border-radius:6px;
}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .steps li::before{color:var(--accent)}}
:root[data-theme="dark"] .steps li::before{color:var(--accent)}

footer{
  margin-top:3.5rem; padding-top:1.35rem; border-top:1px solid var(--line);
  color:var(--muted); font-size:.875rem;
}
footer nav{display:flex; gap:1.1rem; flex-wrap:wrap; margin-bottom:.6rem}
.tagline{font-family:"Fraunces",Georgia,serif; font-style:italic; font-weight:500}
`;

const layout = (title: string, crumb: string, body: string) => `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title === SERVICE ? `${SERVICE} · ${BRAND}` : `${title} · ${SERVICE}`}</title>
<meta name="description" content="${SERVICE} by ${BRAND} — connect an AI assistant to the furniture library.">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#0c0d0a">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONTS}" rel="stylesheet">
<style>${STYLES}</style>
</head>
<body>
<div class="topbar"><div class="topbar-in">
  <a class="wordmark" href="/">${BRAND}</a>
  <span class="crumb">${crumb}</span>
</div></div>
<div class="wrap">
${body}
<footer>
  <nav>
    <a href="/">Home</a>
    <a href="/privacy">Privacy</a>
    <a href="/terms">Terms</a>
  </nav>
  <div>For support, contact your internal Langham Estate support team.</div>
  <div style="margin-top:.35rem">Last updated ${UPDATED}</div>
</footer>
</div>
</body></html>`;

const html = (title: string, crumb: string, body: string) =>
  new Response(layout(title, crumb, body), {
    // Short TTL: these are policy pages that may need correcting, and a long edge
    // cache makes edits look like they did not deploy.
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });

export function landingPage(origin: string): Response {
  return html(
    SERVICE,
    "Furniture Library Connector",
    `<h1>Furniture Library Connector</h1>
<p class="lede">Connect a compatible AI assistant to the Office Furniture Library using your own Airtable account.</p>

<div class="callout">
  <span class="label">Connect with this URL</span>
  <span class="url">${origin}/mcp</span>
</div>

<p>Sign in with your own Airtable account and select the base you are authorized to use. Review the requested permissions before connecting.</p>
<p>Read the <a href="/privacy">privacy notice</a> and <a href="/terms">terms of use</a> before using the connector.</p>`,
  );
}

export function privacyPage(origin: string): Response {
  return html(
    "Privacy",
    "Privacy Policy",
    `<h1>Privacy Notice</h1>
<p class="lede">${SERVICE}, operated by ${BRAND}. Last updated ${UPDATED}.</p>

<p>This internal connector lets authorized users access Airtable furniture library data from a compatible AI assistant.</p>

<h2>Information processed</h2>
<p>When you connect, Airtable authorizes access to the resources you select. The connector processes your Airtable account identifier, authorization tokens, and the records, schema and attachments needed to fulfil requests. It requests read access to records and base schema and access to your account email.</p>

<h2>How information is handled</h2>
<p>The connector runs on Cloudflare Workers and forwards requests between your AI client and Airtable. The Worker has no application database or file storage binding. It encrypts authorization information for the client to hold and processes it in memory when handling requests. Its application logging is disabled; Cloudflare and the other services involved may process or retain information under their own settings and policies.</p>
<p>Your AI provider receives the information returned to your assistant, including requested images. Its handling of that information is governed by your account and provider settings. These pages also load fonts from Google.</p>

<h2>Access and questions</h2>
<p>Use your own Airtable account and select only resources you are authorized to access. You can revoke the integration in your Airtable account settings. Revoking access does not automatically delete information already held by your AI provider or other services.</p>
<p>For privacy questions or requests, contact your internal ${BRAND} support team.</p>
<p>Updates to this notice will be published at <code>${origin}/privacy</code>.</p>`,
  );
}

export function termsPage(origin: string): Response {
  return html(
    "Terms",
    "Terms of Service",
    `<h1>Terms of Use</h1>
<p class="lede">${SERVICE}, operated by ${BRAND}. Last updated ${UPDATED}.</p>

<h2>Purpose and access</h2>
<p>This connector is intended for authorized ${BRAND} users accessing the Office Furniture Library. Use your own Airtable account, access only information you are permitted to use, and follow company policies.</p>

<h2>Using the connector</h2>
<p>Review access requests and AI-generated results. The connector provides read-only access and does not expose tools for modifying Airtable data.</p>
<p>The connector depends on Airtable, Cloudflare and your AI provider and may be changed or unavailable. Use of those services remains subject to their own terms and your organization's policies.</p>

<h2>Privacy and support</h2>
<p>See the <a href="/privacy">privacy notice</a> for information about data processing. For support, contact your internal ${BRAND} support team.</p>
<p>Updates to these terms will be published at <code>${origin}/terms</code>.</p>`,
  );
}
