import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { buildServer } from "../src/mcp";
import { furnitureSetHtml } from "../src/tools/furniture-set-ui";
import { runMessages } from "../src/transport";
import type { Env, Props } from "../src/types";

const props: Props = {
  userId: "user",
  airtableAccessToken: "test-token",
  expiresAt: Date.now() + 60_000,
  scope: "data.records:read schema.bases:read user.email:read",
};

test("set preparation includes every picture and reports missing or unsupported pictures", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(input.toString());
    if (url.hostname === "api.airtable.com") {
      if (url.pathname.endsWith("/recSet")) {
        return Response.json({ id: "recSet", fields: {
          "Set Name": "Test set",
          "Set Placements": ["recPlacement1", "recPlacement2", "recPlacement3", "recPlacement4"],
        } });
      }
      if (url.pathname.endsWith("/Set%20Placements")) {
        return Response.json({ records: [
          { id: "recPlacement1", fields: { Item: ["recItem1"], Code: "W01", Quantity: 2, "Placement Area": ["recAreaW"] } },
          { id: "recPlacement2", fields: { Item: ["recItem1"], Code: "M01", Quantity: 1, "Placement Area": ["recAreaM"] } },
          { id: "recPlacement3", fields: { Item: ["recItem2"], Code: "M02", Quantity: 1, "Placement Area": ["recAreaM"] } },
          { id: "recPlacement4", fields: { Item: ["recItem3"], Code: "M03", Quantity: 1, "Placement Area": ["recAreaM"] } },
        ] });
      }
      if (url.pathname.endsWith("/Areas")) {
        return Response.json({ records: [
          { id: "recAreaW", fields: { Area: "Workstation" } },
          { id: "recAreaM", fields: { Area: "Meeting Room" } },
        ] });
      }
      if (url.pathname.endsWith("/Furniture%20Items")) {
        return Response.json({ records: [
          { id: "recItem1", fields: { Name: "Desk", Pictures: [
            { id: "att1", url: "https://images.test/one", type: "image/png", size: 4, filename: "one.png" },
            { id: "att2", url: "https://images.test/two", type: "image/png", size: 4, filename: "two.png" },
          ], "Hero Image Attachment ID": "att2" } },
          { id: "recItem2", fields: { Name: "Chair" } },
          { id: "recItem3", fields: { Name: "Table", Pictures: [
            { id: "att3", url: "https://images.test/three", type: "image/avif", size: 4, filename: "three.avif" },
          ] } },
        ] });
      }
    }
    assert.fail(`Set preparation must not download attachments: ${url.hostname}`);
  };
  try {
    const server = buildServer({} as Env, props, "https://example.test");
    const [reply] = await runMessages(server, [{
      jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "prepare_furniture_set", arguments: { baseId: "appTest", setRecordId: "recSet" } },
    }], 1000);
    assert.equal(reply.result.isError, undefined);
    const preview = reply.result._meta.furnitureSet;
    assert.equal(preview.name, "Test set");
    assert.equal(preview.items.length, 3);
    assert.deepEqual(preview.items[0].placements, [
      { code: "W01", area: "Workstation" },
      { code: "M01", area: "Meeting Room" },
    ]);
    assert.equal(preview.imageMode, "sheets");
    assert.deepEqual(preview.items[0].pictures.map((picture: { id: string }) => picture.id), ["att1", "att2"]);
    assert.equal(preview.items[1].pictures.length, 0);
    assert.match(preview.items[1].issue, /no pictures/i);
    assert.match(preview.items[2].issue, /image\/avif/);
    assert.ok(!JSON.stringify(reply.result).includes("images.test"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("image batches return all 90 requested images without exposing attachment URLs", async () => {
  const originalFetch = globalThis.fetch;
  const items = Array.from({ length: 30 }, (_, index) => ({
    id: `recItem${index}`,
    fields: { Pictures: Array.from({ length: 3 }, (_, image) => ({
      id: `att${index}x${image}`,
      url: `https://images.test/${index}/${image}`,
      type: "image/png",
      size: 4,
    })) },
  }));
  const requested = items.flatMap((item) => item.fields.Pictures.map((picture) => ({
    itemId: item.id, pictureId: picture.id,
  })));
  let fetchCount = 0;
  globalThis.fetch = async (input) => {
    fetchCount++;
    const url = new URL(input.toString());
    if (url.hostname === "api.airtable.com") return Response.json({ records: items });
    assert.equal(url.hostname, "images.test");
    return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
  };
  try {
    const received: string[] = [];
    for (let offset = 0; offset < requested.length; offset += 10) {
      const before = fetchCount;
      const [reply] = await runMessages(buildServer({} as Env, props, "https://example.test"), [{
        jsonrpc: "2.0", id: offset + 1, method: "tools/call",
        params: {
          name: "fetch_furniture_set_images",
          arguments: { baseId: "appTest", images: requested.slice(offset, offset + 10) },
        },
      }], 1000);
      assert.equal(reply.result.isError, undefined);
      const pictures = reply.result._meta.pictures;
      received.push(...pictures.map((picture: { id: string }) => picture.id));
      assert.ok(pictures.every((picture: { data: string }) => picture.data === "iVBORw=="));
      assert.ok(fetchCount - before <= 50);
      assert.ok(!JSON.stringify(reply.result).includes("images.test"));
    }
    assert.deepEqual(received, requested.map((picture) => picture.pictureId));
    const [missing] = await runMessages(buildServer({} as Env, props, "https://example.test"), [{
      jsonrpc: "2.0", id: 100, method: "tools/call",
      params: {
        name: "fetch_furniture_set_images",
        arguments: { baseId: "appTest", images: [{ itemId: "recItem0", pictureId: "attMissing" }] },
      },
    }], 1000);
    assert.equal(missing.result.isError, true);
    assert.match(missing.result.content[0].text, /attMissing/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("one confirmation sends 90 photos as 10 fixed-grid contact sheets", async () => {
  class Element {
    listeners: Record<string, () => void> = {};
    disabled = false;
    textContent = "";
    addEventListener(name: string, handler: () => void) { this.listeners[name] = handler; }
  }
  class Image {
    width = 1024;
    height = 768;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_value: string) { queueMicrotask(() => this.onload?.()); }
  }
  const elements: Record<string, Element> = {
    title: new Element(), send: new Element(), status: new Element(),
  };
  const messages: Array<{ method: string; id?: number; params?: any }> = [];
  let listener: (event: unknown) => void = () => {};
  let canvasCount = 0;
  let drawnPhotos = 0;
  const captions: string[] = [];
  const document = {
    getElementById: (id: string) => elements[id],
    createElement: (tag: string) => {
      assert.equal(tag, "canvas");
      const index = canvasCount++;
      return {
        width: 0, height: 0,
        getContext: () => ({
          fillRect: () => {}, strokeRect: () => {},
          drawImage: () => { drawnPhotos++; },
          fillText: (text: string) => { captions.push(text); },
        }),
        toDataURL: (mimeType: string) => `data:${mimeType};base64,SHEET${index}`,
      };
    },
  };
  const preview = {
    baseId: "appTest", name: "Set", imageMode: "sheets",
    items: Array.from({ length: 30 }, (_, index) => ({
      id: `rec${index}`, name: `Furniture ${index}`,
      placements: [{ code: `W${index}`, area: "Workstation" }], issue: null,
      pictures: Array.from({ length: 3 }, (_, image) => ({
        id: `att${index}x${image}`, filename: "picture.png", mimeType: "image/png", size: 4,
      })),
    })),
  };
  const parent = { postMessage(message: { method: string; id?: number; params?: any }) {
    messages.push(message);
    if (message.method === "ui/initialize") {
      queueMicrotask(() => listener({ source: parent, data: {
        id: message.id, result: { hostCapabilities: {}, hostContext: {} },
      } }));
    } else if (message.method === "ui/notifications/initialized") {
      queueMicrotask(() => listener({ source: parent, data: {
        method: "ui/notifications/tool-result", params: { _meta: { furnitureSet: preview } },
      } }));
    } else if (message.method === "tools/call") {
      queueMicrotask(() => listener({ source: parent, data: {
        id: message.id,
        result: { _meta: { pictures: message.params.arguments.images.map((image: { itemId: string; pictureId: string }) => ({
          itemId: image.itemId, id: image.pictureId, mimeType: "image/png", data: "iVBORw==",
        })) } },
      } }));
    } else if (message.method === "ui/message") {
      queueMicrotask(() => listener({ source: parent, data: { id: message.id, result: {} } }));
    }
  } };
  const script = furnitureSetHtml.match(/<script>([\s\S]*)<\/script>/)?.[1];
  assert.ok(script);
  runInNewContext(script, {
    document, Image, setTimeout, clearTimeout,
    window: { parent, addEventListener: (_: string, handler: typeof listener) => { listener = handler; } },
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(elements.send.disabled, false);
  assert.equal(messages.some((message) => message.method === "ui/message"), false);
  assert.equal(messages.some((message) => message.method === "tools/call"), false);
  elements.send.listeners.click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(messages.filter((message) => message.method === "tools/call").length, 9);
  const sent = messages.find((message) => message.method === "ui/message");
  assert.ok(sent);
  const images = sent.params.content.filter((part: { type: string }) => part.type === "image");
  assert.equal(images.length, 10);
  assert.ok(images.every((image: { mimeType: string }, index: number) =>
    image.mimeType === "image/jpeg" && image.data === `SHEET${index}`));
  assert.equal(drawnPhotos, 90);
  assert.ok(captions.some((text) => text.includes("Furniture 0")));
  assert.ok(captions.some((text) => text.includes("Workstation")));
  assert.ok(captions.every((text) => !/ x\d/.test(text)));
  assert.equal(elements.send.disabled, true);
  elements.send.listeners.click();
  assert.equal(messages.filter((message) => message.method === "ui/message").length, 1);
});

test("a failed batch sends no partial image message", async () => {
  class Element {
    listeners: Record<string, () => void> = {};
    disabled = false;
    textContent = "";
    addEventListener(name: string, handler: () => void) { this.listeners[name] = handler; }
  }
  const elements: Record<string, Element> = {
    title: new Element(), send: new Element(), status: new Element(),
  };
  const messages: Array<{ method: string; id?: number }> = [];
  let listener: (event: unknown) => void = () => {};
  const parent = { postMessage(message: { method: string; id?: number }) {
    messages.push(message);
    if (message.method === "ui/initialize") {
      queueMicrotask(() => listener({ source: parent, data: {
        id: message.id, result: { hostCapabilities: {}, hostContext: {} },
      } }));
    } else if (message.method === "ui/notifications/initialized") {
      queueMicrotask(() => listener({ source: parent, data: {
        method: "ui/notifications/tool-result", params: { _meta: { furnitureSet: {
          baseId: "appTest", name: "Set", items: [{
            id: "rec1", name: "Desk", placements: [], issue: null,
            pictures: [{ id: "att1", filename: "desk.png", mimeType: "image/png", size: 4 }],
          }],
        } } },
      } }));
    } else if (message.method === "tools/call") {
      queueMicrotask(() => listener({ source: parent, data: {
        id: message.id, result: { isError: true, content: [{ type: "text", text: "Download failed" }] },
      } }));
    }
  } };
  const script = furnitureSetHtml.match(/<script>([\s\S]*)<\/script>/)?.[1];
  assert.ok(script);
  runInNewContext(script, {
    document: { getElementById: (id: string) => elements[id] }, setTimeout, clearTimeout,
    window: { parent, addEventListener: (_: string, handler: typeof listener) => { listener = handler; } },
  });
  await new Promise((resolve) => setImmediate(resolve));
  listener({ source: parent, data: {
    method: "ui/notifications/tool-result", params: { _meta: { furnitureSet: {
      baseId: "appTest", name: "Set", items: [{
        id: "rec1", name: "Desk", placements: [], issue: "No pictures are available.",
        pictures: [],
      }],
    } } },
  } });
  assert.equal(elements.send.disabled, true);
  assert.match(elements.status.textContent, /missing or unsupported/i);
  listener({ source: parent, data: {
    method: "ui/notifications/tool-result", params: { _meta: { furnitureSet: {
      baseId: "appTest", name: "Set", items: [{
        id: "rec1", name: "Desk", placements: [], issue: null,
        pictures: [{ id: "att1", filename: "desk.png", mimeType: "image/png", size: 4 }],
      }],
    } } },
  } });
  elements.send.listeners.click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(messages.some((message) => message.method === "ui/message"), false);
  assert.match(elements.status.textContent, /no images were sent.*download failed/i);
});
