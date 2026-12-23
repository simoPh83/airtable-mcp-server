import { z } from "zod";
import type { Query } from "../airtable";
import { encodePathSegment } from "../airtable";
import { run, type ToolRegistrar } from "./helpers";

const sortSchema = z
  .array(z.object({ field: z.string(), direction: z.enum(["asc", "desc"]).optional() }))
  .optional();

export const registerRecordTools: ToolRegistrar = (server, ctx) => {
  const { client } = ctx;

  server.tool(
    "list_records",
    "List records from a table. Supports filtering (filterByFormula), sorting, field selection, views, and pagination via `offset`. Returns { records, offset? }; re-call with the returned `offset` to page. Prefer table/field IDs over names for stability. Only requests one page (max 100) per call.",
    {
      baseId: z.string().describe("Base ID, e.g. appXXXXXXXXXXXXXX"),
      tableIdOrName: z.string().describe("Table ID (tbl...) or table name"),
      view: z.string().optional().describe("View ID or name to apply its filters/sort/field order"),
      fields: z.array(z.string()).optional().describe("Field names or IDs to return (omit for all)"),
      filterByFormula: z.string().optional().describe("Airtable formula, e.g. \"{Status}='Done'\""),
      sort: sortSchema.describe("Ordered sort keys"),
      maxRecords: z.number().int().positive().optional(),
      pageSize: z.number().int().min(1).max(100).optional().describe("Records per page, max 100"),
      offset: z.string().optional().describe("Pagination token from a previous response"),
      cellFormat: z.enum(["json", "string"]).optional().describe("'string' requires timeZone + userLocale"),
      timeZone: z.string().optional(),
      userLocale: z.string().optional(),
      returnFieldsByFieldId: z.boolean().optional().describe("Key cells by field ID instead of name"),
      recordMetadata: z.array(z.enum(["commentCount"])).optional(),
    },
    async (a) =>
      run(async () => {
        const query: Query = {
          view: a.view,
          filterByFormula: a.filterByFormula,
          maxRecords: a.maxRecords,
          pageSize: a.pageSize,
          offset: a.offset,
          cellFormat: a.cellFormat,
          timeZone: a.timeZone,
          userLocale: a.userLocale,
          returnFieldsByFieldId: a.returnFieldsByFieldId,
          fields: a.fields,
          recordMetadata: a.recordMetadata,
        };
        a.sort?.forEach((s, i) => {
          query[`sort[${i}][field]`] = s.field;
          if (s.direction) query[`sort[${i}][direction]`] = s.direction;
        });
        return client.get(`/v0/${a.baseId}/${encodePathSegment(a.tableIdOrName)}`, query);
      }),
  );

  server.tool(
    "get_record",
    "Fetch a single record by ID.",
    {
      baseId: z.string(),
      tableIdOrName: z.string(),
      recordId: z.string(),
      cellFormat: z.enum(["json", "string"]).optional(),
      returnFieldsByFieldId: z.boolean().optional(),
    },
    async (a) =>
      run(() =>
        client.get(`/v0/${a.baseId}/${encodePathSegment(a.tableIdOrName)}/${a.recordId}`, {
          cellFormat: a.cellFormat,
          returnFieldsByFieldId: a.returnFieldsByFieldId,
        }),
      ),
  );

};
