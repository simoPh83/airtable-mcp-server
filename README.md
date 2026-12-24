# Airtable MCP Server

A read-only MCP connector for accessing Airtable records, schemas and
attachments from a compatible AI client. It runs on Cloudflare Workers.
Each user authorizes their own Airtable account and selects the bases to share.

The connector requests `data.records:read`, `schema.bases:read` and
`user.email:read`. It exposes no create, update, delete, upload or
webhook-modification tools, and rejects non-GET Airtable API requests.
Airtable permissions and organization policies still apply. The
`list_comments` and `list_webhooks` tools require separate Airtable scopes
that this connector does not currently request.

## Tools

- `list_bases`, `get_base_schema`, `list_records`, `get_record`, `whoami`
- `download_attachment`: set `inline: true` to return supported images as
  MCP image content. The inline limit is 8 MiB.
- `prepare_furniture_set`: for the Office Furniture Library schema, show a
  single confirmation without a furniture preview. After confirmation,
  `fetch_furniture_set_images` retrieves every image in batches and the card
  composites them into labelled contact sheets (browser canvas, 9 photos per
  2048px sheet, 512px tiles, captions with item name, area and placement
  codes) and sends the sheets to the conversation. Quantities are not read
  from Airtable; they come from the user's spaceplan or conversation. This
  keeps the
  handoff within ChatGPT's 20-file image-generation limit; 19 sheets maximum.
  The `imageMode` parameter currently accepts only `"sheets"`; `"hero"` and
  `"all"` are planned modalities. An MCP Apps-compatible client supporting
  tool calls and image messages is required. Each downloaded image and batch
  is limited to 8 MiB and the complete download to 64 MiB. Missing,
  unsupported, oversized or failed images prevent sending a partial set.
  ChatGPT's handling of the contact-sheet workflow is not yet verified.
  The handoff does not establish that an image generator used those images.
- `list_comments` and `list_webhooks`: require additional Airtable scopes.

Temporary attachment URLs are access links; avoid sharing them unnecessarily.
Clients differ in how they handle image content, so verify that the intended
client can inspect the returned image.

## Checking the deployed version

The connector version comes from `package.json`. Bump it before each deploy:

```powershell
npm version patch --no-git-tag-version
npm run deploy
```

Verify what is actually live (the version label on ChatGPT's plugin page may
not track deploys):

- `curl.exe https://airtable-mcp-server.simone-morciano.workers.dev/health`
  returns `{ "ok": true, "version": "..." }`.
- `whoami` includes `connectorVersion`.
- The furniture-set confirmation card shows `Connector v...` at the bottom.

If `/health` shows the new version but ChatGPT shows the old card, the
connector refresh has not taken effect yet.

## Tests

On Windows, run the focused tests using the bundler installed with Wrangler:

```powershell
.\node_modules\.bin\esbuild.cmd .\tests\read-only.test.ts .\tests\furniture-set.test.ts --bundle --platform=node --format=esm --outdir=.\.wrangler\focused-tests
node --test .\.wrangler\focused-tests\*.js
```

## Setup

Install dependencies with `npm install`. Configure a Cloudflare Worker using
`wrangler.jsonc`, and register an Airtable OAuth integration with the Worker
URL ending in `/callback` as its redirect URL. Enable the three scopes above in
the Airtable integration.

Store `AIRTABLE_CLIENT_ID`, `AIRTABLE_CLIENT_SECRET` and `TOKEN_SEALING_KEY`
as Cloudflare secrets using `npx wrangler secret put <NAME>`. Do not commit
credentials. Run `npm run typecheck`, then deploy with `npm run deploy`.

Connect a supported client to the Worker's HTTPS `/mcp` endpoint and authorize
with Airtable. The Worker serves its privacy and terms pages at `/privacy` and
`/terms`. Before enabling access for other users, review the notices, security
and your organization's policies.

## Data handling

The Worker has no application database or file-storage binding. Authorization
information is encrypted for the client to hold and processed in memory for
requests. Application logging is disabled. Cloudflare, Airtable and the AI
client provider may process or retain information under their own settings and
policies; revoking Airtable access does not delete data held by those services.

## License

MIT
