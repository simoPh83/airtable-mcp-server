# Colleague onboarding — ChatGPT furniture connector

Audience: colleagues who will generate furnished office visualisations in ChatGPT
using the Office Furniture Library Airtable base.

Time needed: ~5 minutes per person. No developer setup required.

## What you need before you start

- A ChatGPT account with the Langham Furniture Images GEN project (and its
  connector) shared with you by Simone.
- An Airtable account with **read access to the Office Furniture Library base**
  (ask Simone to invite you if you don't have it).
- Your own login for both services. Never share accounts or credentials.

You do **not** need to create anything in the Airtable developer hub.
The OAuth integration already exists; each person simply authorizes it with
their own Airtable account.

## 1. Add the connector in ChatGPT

1. In ChatGPT, go to **Settings → Connectors / Plugins**.
2. Add a custom connector with this MCP URL:
   `https://airtable-mcp-server.simone-morciano.workers.dev/mcp`
3. When prompted, sign in with **your own Airtable account** and authorize the
   integration on the Airtable consent screen, granting access to the
   **Office Furniture Library** base.
   - Requested scopes: read records, read base schema, read your email.
   - The connector is **read-only**: it cannot create, edit or delete anything
     in Airtable.
4. Open the **Langham Furniture Images GEN** project and start a new chat.

If the connector was already added but behaves like an old version, use the
refresh/reconnect option in the plugin settings (occasionally takes 2–3
attempts).

## 2. Check it works

In the project chat, ask:

> Use the Contemporary warm furniture set from the Office Furniture Library.
> Prepare all of its images.

Expected flow:

1. ChatGPT resolves the set and shows a small confirmation card
   (**no furniture preview**).
2. The card footer shows **Connector v1.1.1 · contact-sheet mode**.
   If the version is older or missing, refresh the connector and start a new chat.
3. Click **OK, use this set**. The connector downloads every product photo in
   batches and sends them as labelled **contact sheets** (9 photos per sheet).
4. ChatGPT proposes a layout and quantities, then generates the visualisation.

Notes:

- Quantities are **not** taken from Airtable. They come from your spaceplan or
  written brief, or ChatGPT proposes them—adjust in conversation.
- Furniture pieces always come from the selected set; accessories and plants
  may be added to match the style.
- If an item has missing or unsupported photos (e.g. AVIF), the card stays
  disabled and lists the issues. Tell Simone so the library can be fixed;
  don't generate with missing items.

## 3. If something goes wrong

| Symptom | What to do |
|---|---|
| Connector fails to authorize | Check you have access to the Office Furniture Library base; retry in a browser where you're logged into Airtable |
| Old behaviour / old card version | Refresh or reconnect the plugin, then start a **new** chat |
| Card disabled with image issues | Report the listed items to Simone; fix the images in Airtable |
| Unexpected tool errors | Start a new chat; if it persists, send Simone the chat link |

For technical checks, the health endpoint shows the deployed version:
`https://airtable-mcp-server.simone-morciano.workers.dev/health`

## Privacy in one paragraph

The connector runs on Cloudflare, stores nothing (no database, no files, no
logs) and only reads Airtable with **your own** permissions. Images and chat
content are processed by ChatGPT and Cloudflare under their own policies.
Revoking Airtable access does not delete data already held by those services.
