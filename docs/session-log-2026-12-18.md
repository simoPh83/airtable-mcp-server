# Session log: Airtable MCP proof of concept

Date: 18 December 2026

## Goal

Enable an AI client to inspect actual furniture catalogue images from Airtable
without changing Airtable data. The eventual target is ChatGPT; first verify the
flow with MCP Inspector and VS Code Copilot. See
[the original handover](Langham_Airtable_MCP_Setup_Handover.md) for context;
its setup status predates this session.

## Completed

- Installed npm dependencies and ran `npm audit fix`. The command reported zero
  vulnerabilities at the time. The lockfile changed; audit results may change.
- Created a Cloudflare account and registered a `workers.dev` subdomain.
  Updated `wrangler.jsonc` to remove the upstream account and custom route,
  then deployed the Worker. The current MCP endpoint is configured in
  [`.vscode/mcp.json`](../.vscode/mcp.json).
- Created an Airtable OAuth integration in development mode and configured the
  Worker secrets `AIRTABLE_CLIENT_ID`, `AIRTABLE_CLIENT_SECRET`, and
  `TOKEN_SEALING_KEY` in Cloudflare. Do not record their values here.
- Changed the requested Airtable scopes to `data.records:read`,
  `schema.bases:read`, and `user.email:read`. The server still advertises
  write tools; read-only OAuth scopes are intended to prevent their use.
  Write rejection has not been tested.
- Connected MCP Inspector using Airtable OAuth. `get_record` successfully read
  a sample record. `download_attachment` with `inline: true` returned Base64
  data for an image in its `Pictures` field.
- Updated `download_attachment` so inline images are returned as MCP image
  content alongside metadata. Redeployed; the user confirmed that the image
  rendered in MCP Inspector.
- TypeScript checking (`npx tsc --noEmit`) passed after the changes. There was
  no confirmed automated test suite run. The project has no `build` script.
- Added a VS Code remote MCP server configuration, but its connection and
  authorization have not yet been confirmed.

## Next session

1. In VS Code, run **MCP: List Servers** from the Command Palette, select
   **airtable**, start it, and authorize with Airtable if prompted.
2. Test the same record using `download_attachment`, `attachmentField` set to
   `Pictures`, and `inline` enabled. Ask Copilot to describe the actual image,
   then compare the description with the image in Airtable. Inspector rendering
   alone does not establish that an AI model can see it.
3. If successful, investigate ChatGPT's current custom MCP availability and
   requirements using official documentation, then test its actual behavior
   when an appropriate account is available. ChatGPT compatibility and plan
   requirements were not independently verified in this session.
4. Before inviting colleagues, verify Airtable's current requirements for
   moving the OAuth integration beyond development use. An earlier assertion
   that all details would remain unchanged was not verified.
5. Review the exposed tools, security, and business-data access before broader
   use. Avoid granting write permissions without explicit approval.

The original sample record can be selected again in Airtable; record IDs and
temporary attachment URLs are deliberately omitted from this commit-ready log.
Do not paste image data, temporary URLs, or credentials into the log.

## Security and working-tree notes

- `.env.secrets` contains local OAuth credentials. It is ignored and was
  confirmed untracked; never commit or share it. Git ignore alone does not
  protect the file on disk.
- The Worker is publicly reachable, but end-to-end authentication and
  authorization security have not been independently reviewed.
- The MCP Inspector was stopped at the end of the session. It reported that
  OAuth tokens could not be saved to the OS keychain and were kept in memory
  only, so reconnecting may require authorization again. Its local access URL
  contains a token and should not be shared.
- Current changes include the lockfile, OAuth scopes, attachment tool, Worker
  configuration, `.gitignore`, VS Code MCP configuration, and handover docs.
  Review the diff before committing, especially the publicly visible endpoint
  and project-specific documents. No commit or push was made in this session.
