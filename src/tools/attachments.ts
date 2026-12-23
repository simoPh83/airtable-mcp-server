import { z } from "zod";
import { downloadAttachment } from "../attachments";
import { errorResult, jsonResult, type ToolRegistrar } from "./helpers";

export const registerAttachmentDownloadTools: ToolRegistrar = (server, ctx) => {
  server.tool(
    "download_attachment",
    [
      "Read an attachment from a record and return a fresh temporary download URL plus metadata.",
      "Set inline:true to receive image content for small images.",
      "Select an attachment with attachmentId, or use index (default 0, the first).",
    ].join("\n"),
    {
      baseId: z.string(),
      tableIdOrName: z.string(),
      recordId: z.string(),
      attachmentField: z.string().describe("Attachment field name or ID"),
      attachmentId: z.string().optional(),
      index: z.number().int().min(0).optional(),
      inline: z.boolean().optional().describe("Also return the file bytes for small files"),
    },
    async (a) => {
      try {
        const out = await downloadAttachment(ctx.client, a);
        if (a.inline && out.contentBase64 && out.type?.startsWith("image/")) {
          const { contentBase64, ...meta } = out;
          return {
            content: [
              { type: "text" as const, text: JSON.stringify(meta, null, 2) },
              { type: "image" as const, data: contentBase64, mimeType: out.type },
            ],
          };
        }
        return jsonResult(out);
      } catch (e) {
        return errorResult(e);
      }
    },
  );
};
