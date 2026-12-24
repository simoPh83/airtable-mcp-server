import { run, type ToolRegistrar } from "./helpers";
import { SERVER_VERSION } from "../version";

export const registerUserTools: ToolRegistrar = (server, ctx) => {
  server.tool(
    "whoami",
    "Return the authenticated Airtable user's id, email (if user.email:read was granted), the token's scopes, and the connector version.",
    {},
    async () => run(async () => ({
      ...await ctx.client.get(`/v0/meta/whoami`),
      connectorVersion: SERVER_VERSION,
    })),
  );
};
