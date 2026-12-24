import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Env, Props } from "./types";
import { AirtableClient } from "./airtable";
import { registerAllTools } from "./tools";
import { SERVER_VERSION } from "./version";

const INSTRUCTIONS = [
  "This server provides read-only access to the authenticated user's Airtable bases, records, schema, and attachments. Every call acts as the signed-in Airtable account.",
  "",
  "RESOLVE IDS FIRST: call list_bases to turn a base name into its ID, then get_base_schema(baseId) for table IDs, field IDs, field types, and views. Operate on IDs, not names; pass returnFieldsByFieldId:true for rename-stable reads.",
  "",
  "READ records with list_records (filterByFormula, sort, view, field selection; paginate via the returned `offset`). For single/multi-select filters, read get_base_schema first to learn the choice names.",
  "",
  "DOWNLOAD an attachment with download_attachment. Set inline:true to receive supported images as image content. Select the attachment by attachmentId or index; the default is the first attachment. Airtable attachment URLs are temporary.",
  "",
  "FURNITURE VISUALISATIONS: for a selected Office Furniture Library set, use prepare_furniture_set with the base ID and set record ID. Ask the user to confirm the set in the card; no furniture preview or image selection is required. The card composites every photo into labelled contact sheets (9 photos per sheet, 19 sheets maximum) so the handoff stays within ChatGPT's 20-file generation limit. Quantities are intentionally not read from Airtable; they come from the user's spaceplan or are proposed in conversation. Resolve missing or unsupported images before proceeding. After the sheets arrive, proceed to generation without demanding pre-generation proof of generator inputs; verify by comparing the output with the references instead.",
  "",
  "No create, update, delete, upload, or webhook-modification tools are available. Reading comments or listing webhooks requires Airtable scopes not currently requested by this connector.",
].join("\n");

/**
 * Build a server instance for a single request, bound to that caller's Airtable
 * credentials. Nothing is shared between requests or retained after one.
 */
export function buildServer(env: Env, props: Props, requestOrigin: string): McpServer {
  const server = new McpServer(
    {
      name: "airtable-mcp-server",
      title: "Airtable",
      version: SERVER_VERSION,
      websiteUrl: requestOrigin,
      description:
        "Read Airtable records and schema and download attachments using your own Airtable account.",
      // Declares the connector's logo to MCP clients. The tile colour flips so the
      // mark reads against both light and dark chrome.
      icons: [
        { src: `${requestOrigin}/favicon.svg`, mimeType: "image/svg+xml", sizes: ["any"], theme: "light" },
        {
          src: `${requestOrigin}/icon-on-dark.svg`,
          mimeType: "image/svg+xml",
          sizes: ["any"],
          theme: "dark",
        },
        { src: `${requestOrigin}/icon-512.png`, mimeType: "image/png", sizes: ["512x512"] },
      ],
    },
    { instructions: INSTRUCTIONS },
  );

  const client = new AirtableClient(async () => {
    if (Date.now() >= props.expiresAt) {
      throw new Error("Airtable access token expired. Your client should refresh and retry.");
    }
    return props.airtableAccessToken;
  });

  registerAllTools(server, {
    env,
    userId: props.userId,
    client,
    origin: requestOrigin,
    accessToken: props.airtableAccessToken,
    accessTokenExpiresAt: props.expiresAt,
  });
  return server;
}
