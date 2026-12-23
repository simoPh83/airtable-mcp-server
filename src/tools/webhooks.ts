import { z } from "zod";
import { run, type ToolRegistrar } from "./helpers";

export const registerWebhookTools: ToolRegistrar = (server, ctx) => {
  server.tool(
    "list_webhooks",
    "List all webhooks on a base.",
    { baseId: z.string() },
    async (a) => run(() => ctx.client.get(`/v0/bases/${a.baseId}/webhooks`)),
  );
};
