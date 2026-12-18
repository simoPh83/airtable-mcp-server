# Handover: Airtable MCP Server setup for Langham Image Gen

## Purpose

Continue setting up a small, self-hosted MCP server that can retrieve
**actual Airtable attachment file bytes** (especially furniture
catalogue images) from the Langham Image Gen project's Airtable base.

The goal is to let ChatGPT or another connected AI inspect the real
product images and catalogue data, rather than relying only on temporary
Airtable attachment URLs or approximating furniture.

This is a technical proof of concept. Do not assume that deployment or
ChatGPT compatibility is already working.

## Current status

### GitHub repository

-   User's fork: https://github.com/simoPh83/airtable-mcp-server
-   Upstream project: https://github.com/3nuggets/airtable-mcp-server
-   The fork was verified to exist and to be marked as a fork of the
    upstream repository.
-   Default branch: `main`.
-   The user has a GitHub account connected to the AI they intend to use
    for the handover.

### Local Windows environment

-   Operating system: Windows.
-   Node.js: `v22.23.4` (confirmed).
-   npm: `10.9.9` (confirmed).
-   Git: `2.56.0.windows.4` (confirmed).
-   The user says they have already opened the project folder in Visual
    Studio Code.
-   It is not yet confirmed whether `npm install` has been run
    successfully.

### Not yet completed / not yet verified

-   Review of the repository's current source code, scripts,
    configuration and deployment requirements.
-   Dependency installation.
-   Local build or tests.
-   Cloudflare Worker deployment (if the repository's current
    implementation supports and requires it).
-   Airtable OAuth application setup and credentials.
-   Secure configuration of server secrets.
-   Connection of the deployed MCP endpoint to ChatGPT or the target AI.
-   End-to-end test retrieving and exposing a real Airtable attachment
    as usable image content.

## Candidate repository and key feature to verify

The selected candidate is `3nuggets/airtable-mcp-server`, forked to
`simoPh83/airtable-mcp-server`.

Earlier source inspection identified an attachment download function in
`src/attachments.ts` named `downloadAttachment`. It appeared to support
an `inline: true` option and return attachment content as Base64
(`contentBase64`), with an indicated maximum inline size of 8 MB.

**Important:** Re-open and verify the current code in the user's fork
before relying on this description. Check whether the feature still
exists, how it is exposed as an MCP tool, its size limits, and whether
the target AI can actually consume the returned image bytes. Returning
Base64 text does not automatically mean the AI will treat it as an
image.

The repository documentation appeared to describe Claude integrations,
but did not establish ChatGPT compatibility. Treat compatibility with
the user's target AI as an open question to test, not a guarantee.

## Immediate next step

The user has the repository folder open in Visual Studio Code.

1.  Open **Terminal → New Terminal** in VS Code.

2.  Check that the terminal is in the repository root (the folder
    containing `package.json`).

3.  Run:

    ``` powershell
    npm install
    ```

4.  Wait for completion and inspect any errors or warnings.

5.  Then inspect `package.json`, `README.md`, deployment configuration
    (for example `wrangler.toml` or `wrangler.jsonc`, if present), and
    the source code before running build/deploy commands.

Do not blindly deploy or assume the README's steps are still correct.
First establish the actual project structure and deployment model.

## Suggested work plan

### Phase 1 --- Inspect and prepare

-   Confirm the VS Code terminal is in the repository root.
-   Run `npm install`.
-   Inspect package scripts and identify the supported build/test
    commands.
-   Review the MCP server implementation, authentication flow,
    attachment download code and deployment configuration.
-   Check whether the repository is maintained and whether any security
    or compatibility concerns are apparent.
-   Make a small plan based on the current code, rather than editing
    files speculatively.

### Phase 2 --- Configure Airtable access safely

-   Determine the minimum Airtable OAuth scopes required for read-only
    access to the relevant base and attachments.
-   Prefer read-only permissions for the proof of concept.
-   Do not enable write scopes unless a later, explicit requirement
    makes them necessary.
-   Explain where the user should create/configure any required Airtable
    OAuth integration.
-   Configure credentials using the hosting provider's secret-management
    mechanism, not source files or committed `.env` files.

### Phase 3 --- Deploy only after review

If the current repository supports Cloudflare Workers and Cloudflare
remains the appropriate hosting option:

-   Explain the required Cloudflare account and deployment steps.
-   Use the repository's actual configuration and scripts.
-   Set secrets using secure CLI commands.
-   Do not ask the user to paste secrets into chat, GitHub issues,
    source files, or this handover.
-   Check that no credentials or tokens are committed to Git.

If another deployment method is more appropriate based on the current
code, explain why before proceeding.

### Phase 4 --- Connect and test the MCP server

-   Establish the exact HTTPS MCP endpoint and supported authentication
    method.
-   Check the current target AI's official custom MCP connection
    requirements.
-   Connect the server using the supported UI.
-   Review the tools exposed by the server before enabling them.
-   Test with one known Airtable record and one small image attachment.
-   Confirm whether the AI receives actual image content in a form it
    can inspect, rather than only a URL or an uninterpreted Base64
    string.
-   Record the exact working tool name, arguments and result so the
    setup can be resumed later.

## Airtable / Langham Image Gen project requirements

The MCP server is intended to support the Langham Image Gen project,
which uses the Airtable **Office Furniture Library**.

When using Airtable data for furnishing visualisations:

-   Use actual furniture catalogue products and their real attachment
    images.
-   Use the actual dimensions, colour/fabric references, furniture set
    information, Set Placements codes and quantities recorded in
    Airtable.
-   Preserve the building architecture.
-   Keep furniture layouts consistent across different views of the same
    space.
-   Never invent or alter placement codes.
-   Do not substitute approximate furniture models when an exact
    catalogue model is available.
-   Do not modify Airtable records unless the user explicitly asks for
    that.

The immediate technical objective is to prove that the AI can retrieve
and visually inspect real Airtable attachment images. Do not start
changing furniture records or other Airtable data as part of this setup.

## Security and reliability rules

1.  Never ask the user to paste Airtable access tokens, OAuth client
    secrets, Cloudflare API tokens, signing/sealing keys or other
    credentials into the chat.
2.  Use environment variables or the hosting provider's secret store as
    appropriate.
3.  Keep Airtable permissions read-only for the initial test.
4.  Inspect third-party code before deploying it or granting it access
    to business data.
5.  Do not commit secrets, `.env` files or credential files to GitHub.
6.  Do not claim the integration works until an end-to-end test
    succeeds.
7.  Treat Base64 output and image understanding as separate issues:
    verify the target AI can actually process the returned attachment.
8.  Do not modify Airtable data during the proof of concept.

## What the assisting AI should do

Please take over from the current state above and guide the user through
the remaining work **one step at a time**.

-   First, inspect the connected GitHub repository
    `simoPh83/airtable-mcp-server` and its current files.
-   Do not assume the repository state from this handover is still
    current; verify it.
-   Ask the user to run `npm install` in the VS Code terminal if it has
    not already been completed.
-   Explain commands in plain language and give one small actionable
    step at a time.
-   Wait for the user to report results before moving to the next step.
-   Before deployment, explain what access the server will receive and
    what data it can read.
-   Prefer the least-privilege, read-only setup.
-   If the repository is unsuitable, explain the issue and recommend a
    safer or simpler alternative rather than forcing the original plan.
-   Keep a concise record of completed steps, exact errors and verified
    configuration (never record secret values), so the user can bring
    the work back to ChatGPT later.

## Handover checkpoint

**Last confirmed user action:** Git version check succeeded, returning:

``` text
git version 2.56.0.windows.4
```

**Last reported environment state:** The user has already opened the
project folder in Visual Studio Code.

**Next action:** Confirm the terminal is in the repository root and run
`npm install` if it has not already been run.
