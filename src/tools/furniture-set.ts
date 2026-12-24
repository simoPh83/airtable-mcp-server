import { z } from "zod";
import { base64ByteLength, bytesToBase64 } from "../attachments";
import { encodePathSegment, type AirtableClient } from "../airtable";
import { chunk, errorResult, type ToolRegistrar } from "./helpers";
import { furnitureSetHtml, furnitureSetUri } from "./furniture-set-ui";

const recordSchema = z.object({
  id: z.string(),
  fields: z.record(z.string(), z.unknown()),
});
const attachmentSchema = z.object({
  id: z.string(),
  url: z.string().url(),
  filename: z.string().optional(),
  type: z.string().optional(),
  size: z.number().nonnegative().optional(),
});
const recordIdSchema = z.string().regex(/^rec[A-Za-z0-9]+$/);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_BATCH_BYTES = 8 * 1024 * 1024;
const SUPPORTED_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

type AirtableRecord = z.infer<typeof recordSchema>;
type Attachment = z.infer<typeof attachmentSchema>;
// Quantities are deliberately not read from Airtable: they come from the
// user's spaceplan or are proposed in conversation before generation.
type Placement = { code: string; area: string };
// "hero" (one image per item) and "all" (every photo individually) are planned
// future modalities; only fixed-grid contact sheets are implemented for now.
export type FurnitureSetImageMode = "sheets" | "hero" | "all";
type Picture = { id: string; filename: string; mimeType: string; data: string };
type SetItem = {
  id: string;
  name: string;
  placements: Placement[];
  pictures: { id: string; filename: string; mimeType: string; size: number | null }[];
  issue: string | null;
};

function linkedIds(value: unknown, description: string): string[] {
  const parsed = z.array(recordIdSchema).safeParse(value ?? []);
  if (!parsed.success) throw new Error(`Invalid linked records in ${description}.`);
  return parsed.data;
}

async function getLinkedRecords(
  client: AirtableClient,
  baseId: string,
  table: string,
  ids: string[],
): Promise<Map<string, AirtableRecord>> {
  const records = new Map<string, AirtableRecord>();
  for (const batch of chunk([...new Set(ids)], 30)) {
    let offset: string | undefined;
    do {
      const filterByFormula = `OR(${batch.map((id) => `RECORD_ID()='${id}'`).join(",")})`;
      const response = z.object({
        records: z.array(recordSchema),
        offset: z.string().optional(),
      }).parse(await client.get(`/v0/${baseId}/${encodePathSegment(table)}`, { filterByFormula, offset }));
      for (const record of response.records) records.set(record.id, record);
      offset = response.offset;
    } while (offset);
  }
  for (const id of ids) {
    if (!records.has(id)) throw new Error(`A linked record in ${table} could not be read (${id}).`);
  }
  return records;
}

async function readPicture(attachment: Attachment, remaining: number): Promise<Picture> {
  if (!attachment.type || !SUPPORTED_TYPES.has(attachment.type)) {
    throw new Error(`Unsupported image format (${attachment.type ?? "not specified"}); use JPEG, PNG, GIF or WebP.`);
  }
  const limit = Math.min(MAX_IMAGE_BYTES, remaining);
  if (attachment.size !== undefined && attachment.size > limit) {
    throw new Error("Image or batch exceeds the 8 MiB limit.");
  }
  let url = attachment.url;
  if (new URL(url).protocol !== "https:") throw new Error("Image download URL must use HTTPS.");
  let response: Response | undefined;
  for (let redirects = 0; redirects <= 2; redirects++) {
    try {
      response = await fetch(url, { redirect: "manual" });
    } catch {
      throw new Error("Could not download the image.");
    }
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get("location");
    if (!location || redirects === 2) throw new Error("Image download has too many redirects or a missing redirect location.");
    const next = new URL(location, url);
    if (next.protocol !== "https:") throw new Error("Image download redirected to an insecure URL.");
    url = next.href;
  }
  if (!response || !response.ok || !response.body) throw new Error(`Image download failed (HTTP ${response?.status ?? "unknown"}).`);
  const length = Number(response.headers.get("content-length"));
  if (length > limit) throw new Error("Image or batch exceeds the 8 MiB limit.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      let part: ReadableStreamReadResult<Uint8Array>;
      try {
        part = await reader.read();
      } catch {
        throw new Error("Image download was interrupted.");
      }
      const { done, value } = part;
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new Error("Image or batch exceeds the 8 MiB limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of chunks) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return {
    id: attachment.id,
    filename: attachment.filename ?? attachment.id,
    mimeType: attachment.type,
    data: bytesToBase64(bytes.buffer),
  };
}

async function buildPreview(client: AirtableClient, baseId: string, setRecordId: string) {
  const set = recordSchema.parse(await client.get(
    `/v0/${baseId}/${encodePathSegment("Furniture Sets")}/${setRecordId}`,
  ));
  const name = typeof set.fields["Set Name"] === "string" ? set.fields["Set Name"] : setRecordId;
  const placementIds = linkedIds(set.fields["Set Placements"], "Furniture Sets");
  if (!placementIds.length) throw new Error(`Furniture set "${name}" has no set placements.`);
  const placements = await getLinkedRecords(client, baseId, "Set Placements", placementIds);
  const areaIds: string[] = [];
  for (const id of placementIds) {
    const linked = linkedIds(placements.get(id)!.fields["Placement Area"], `placement ${id}`);
    if (linked.length !== 1) throw new Error(`Placement ${id} must link to exactly one area.`);
    areaIds.push(linked[0]);
  }
  const areas = await getLinkedRecords(client, baseId, "Areas", areaIds);
  const grouped = new Map<string, Placement[]>();
  for (const [index, id] of placementIds.entries()) {
    const fields = placements.get(id)!.fields;
    const itemIds = linkedIds(fields.Item, `placement ${id}`);
    if (itemIds.length !== 1) throw new Error(`Placement ${id} must link to exactly one furniture item.`);
    const area = areas.get(areaIds[index])!;
    const group = grouped.get(itemIds[0]) ?? [];
    group.push({
      code: typeof fields.Code === "string" ? fields.Code : "",
      area: typeof area.fields.Area === "string" ? area.fields.Area : areaIds[index],
    });
    grouped.set(itemIds[0], group);
  }
  const items = await getLinkedRecords(client, baseId, "Furniture Items", [...grouped.keys()]);
  const preview: SetItem[] = [];
  for (const [id, itemPlacements] of grouped) {
    const fields = items.get(id)!.fields;
    const item: SetItem = {
      id,
      name: typeof fields.Name === "string" ? fields.Name : id,
      placements: itemPlacements,
      pictures: [],
      issue: null,
    };
    const parsed = z.array(attachmentSchema).safeParse(fields.Pictures ?? []);
    if (!parsed.success) {
      item.issue = "Picture metadata is invalid.";
    } else if (!parsed.data.length) {
      item.issue = "No pictures are available for this item.";
    } else {
      const issues: string[] = [];
      for (const picture of parsed.data) {
        if (!picture.type || !SUPPORTED_TYPES.has(picture.type)) {
          issues.push(`${picture.filename ?? picture.id}: unsupported image format (${picture.type ?? "not specified"}); use JPEG, PNG, GIF or WebP.`);
        } else if (picture.size !== undefined && picture.size > MAX_IMAGE_BYTES) {
          issues.push(`${picture.filename ?? picture.id}: image exceeds the 8 MiB per-image limit.`);
        } else {
          item.pictures.push({
            id: picture.id, filename: picture.filename ?? picture.id,
            mimeType: picture.type, size: picture.size ?? null,
          });
        }
      }
      if (issues.length) item.issue = issues.join(" ");
    }
    preview.push(item);
  }
  return { baseId, name, items: preview };
}

export const registerFurnitureSetTool: ToolRegistrar = (server, ctx) => {
  const mimeType = "text/html;profile=mcp-app";
  server.registerResource("furniture-set-preview", furnitureSetUri, { mimeType }, async () => ({
    contents: [{ uri: furnitureSetUri, mimeType, text: furnitureSetHtml }],
  }));
  server.registerTool("prepare_furniture_set", {
    title: "Prepare furniture set",
    description: "Prepare all reference images for a selected Office Furniture Library set, with one confirmation and no furniture preview. Images are sent as labelled contact sheets (imageMode 'sheets') to stay within ChatGPT's 20-file generation limit. Do not claim the image generator used them without verification.",
    inputSchema: {
      baseId: z.string().regex(/^app[A-Za-z0-9]+$/),
      setRecordId: recordIdSchema,
      imageMode: z.enum(["sheets"]).optional(),
    },
    annotations: { readOnlyHint: true },
    _meta: { ui: { resourceUri: furnitureSetUri }, "openai/outputTemplate": furnitureSetUri },
  }, async ({ baseId, setRecordId, imageMode }) => {
    try {
      const preview = await buildPreview(ctx.client, baseId, setRecordId);
      const summary = preview.items.map(({ name, placements, pictures, issue }) => ({
        name, placements, imageCount: pictures.length, issue,
      }));
      return {
        content: [{ type: "text" as const, text: JSON.stringify({
          setName: preview.name, items: summary,
          instruction: "Ask the user to confirm the set in the card. Do not generate until all images have been handed off and their use can be verified.",
        }) }],
        _meta: { furnitureSet: { ...preview, imageMode: imageMode ?? "sheets" } },
      };
    } catch (error) {
      return errorResult(error);
    }
  });
  server.registerTool("fetch_furniture_set_images", {
    title: "Fetch furniture images",
    description: "Fetch a small batch of image attachments for the furniture-set confirmation card. Call only as part of the confirmed set workflow.",
    inputSchema: {
      baseId: z.string().regex(/^app[A-Za-z0-9]+$/),
      images: z.array(z.object({
        itemId: recordIdSchema,
        pictureId: z.string().min(1).max(200),
      })).min(1).max(10),
    },
    annotations: { readOnlyHint: true },
    _meta: { ui: { visibility: ["app"] }, "openai/widgetAccessible": true },
  }, async ({ baseId, images }) => {
    try {
      const unique = new Set(images.map(({ itemId, pictureId }) => JSON.stringify([itemId, pictureId])));
      if (unique.size !== images.length) throw new Error("The image batch contains a duplicate attachment.");
      const records = await getLinkedRecords(ctx.client, baseId, "Furniture Items", images.map(({ itemId }) => itemId));
      const pictures: (Picture & { itemId: string })[] = [];
      let totalBytes = 0;
      for (const { itemId, pictureId } of images) {
        const attachments = z.array(attachmentSchema).parse(records.get(itemId)!.fields.Pictures ?? []);
        const attachment = attachments.find((picture) => picture.id === pictureId);
        if (!attachment) throw new Error(`Attachment ${pictureId} is no longer available for item ${itemId}.`);
        try {
          const picture = await readPicture(attachment, MAX_BATCH_BYTES - totalBytes);
          totalBytes += base64ByteLength(picture.data);
          pictures.push({ ...picture, itemId });
        } catch (error) {
          throw new Error(`Cannot retrieve attachment ${pictureId} for item ${itemId}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      return {
        content: [{ type: "text" as const, text: `Retrieved ${pictures.length} furniture images for the confirmation card.` }],
        _meta: { pictures },
      };
    } catch (error) {
      return errorResult(error);
    }
  });
};
