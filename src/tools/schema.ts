import { z } from "zod";
import { run, type ToolRegistrar } from "./helpers";

export const registerSchemaTools: ToolRegistrar = (server, ctx) => {
  const { client } = ctx;

  server.tool(
    "list_bases",
    "List all bases the user can access, with id, name, and permissionLevel. Paginate with `offset`. Start here to resolve a base name to its ID.",
    { offset: z.string().optional() },
    async (a) => run(() => client.get(`/v0/meta/bases`, { offset: a.offset })),
  );

  server.tool(
    "get_base_schema",
    "Get the full schema of a base: every table with its fields (id, name, type, options) and views. Call this before reading so you can use field IDs and understand field types.",
    {
      baseId: z.string(),
      include: z.array(z.enum(["visibleFieldIds"])).optional(),
    },
    async (a) => run(() => client.get(`/v0/meta/bases/${a.baseId}/tables`, { include: a.include })),
  );
};
