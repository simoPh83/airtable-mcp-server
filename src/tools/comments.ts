import { z } from "zod";
import { encodePathSegment } from "../airtable";
import { run, type ToolRegistrar } from "./helpers";

export const registerCommentTools: ToolRegistrar = (server, ctx) => {
  server.tool(
    "list_comments",
    "List comments on a record (newest first). Paginate with `offset`.",
    {
      baseId: z.string(),
      tableIdOrName: z.string(),
      recordId: z.string(),
      pageSize: z.number().int().min(1).max(100).optional(),
      offset: z.string().optional(),
    },
    async (a) => run(() =>
      ctx.client.get(
        `/v0/${a.baseId}/${encodePathSegment(a.tableIdOrName)}/${a.recordId}/comments`,
        { pageSize: a.pageSize, offset: a.offset },
      ),
    ),
  );
};
