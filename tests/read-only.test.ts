import assert from "node:assert/strict";
import test from "node:test";
import { AirtableClient } from "../src/airtable";
import worker from "../src/index";
import { buildServer } from "../src/mcp";
import { runMessages } from "../src/transport";
import type { Env, Props } from "../src/types";
import { version } from "../package.json";

const env = {} as Env;
const props: Props = {
  userId: "user",
  airtableAccessToken: "test-token",
  expiresAt: Date.now() + 60_000,
  scope: "data.records:read schema.bases:read user.email:read",
};

function server() {
  return buildServer(env, props, "https://example.test");
}

test("only read tools are advertised", async () => {
  const [reply] = await runMessages(server(), [
    { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
  ], 100);
  const names = reply.result.tools.map((tool: { name: string }) => tool.name).sort();
  assert.deepEqual(names, [
    "download_attachment",
    "fetch_furniture_set_images",
    "get_base_schema",
    "get_record",
    "list_bases",
    "list_comments",
    "list_records",
    "list_webhooks",
    "prepare_furniture_set",
    "whoami",
  ]);
});

test("a cached write tool cannot be called", async () => {
  const [reply] = await runMessages(server(), [{
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "delete_records", arguments: {} },
  }], 100);
  assert.ok(reply.error || reply.result?.isError);
});

test("Airtable writes are rejected before obtaining a token", async () => {
  let tokenRequested = false;
  const client = new AirtableClient(async () => {
    tokenRequested = true;
    return "test-token";
  });
  for (const method of ["POST", "PATCH", "PUT", "DELETE"]) {
    await assert.rejects(client.request(method, "/v0/test"), /only permits read-only/);
  }
  assert.equal(tokenRequested, false);
});

test("the health endpoint reports the deployed package version", async () => {
  const response = await worker.fetch(new Request("https://example.test/health"), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, version });
});

test("the upload endpoint is unavailable", async () => {
  const response = await worker.fetch(new Request("https://example.test/upload", {
    method: "POST",
  }), env);
  assert.equal(response.status, 404);
});

test("inline image downloads retain native MCP image content", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = input.toString();
    if (url.startsWith("https://api.airtable.com/")) {
      return Response.json({
        fields: {
          Pictures: [{
            id: "att-test",
            url: "https://example.test/image",
            filename: "image.jpg",
            size: 4,
            type: "image/jpeg",
          }],
        },
      });
    }
    assert.equal(url, "https://example.test/image");
    return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
  };
  try {
    const [reply] = await runMessages(server(), [{
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: {
        name: "download_attachment",
        arguments: {
          baseId: "app-test",
          tableIdOrName: "Furniture Items",
          recordId: "rec-test",
          attachmentField: "Pictures",
          inline: true,
        },
      },
    }], 100);
    assert.equal(reply.result.isError, undefined);
    assert.deepEqual(reply.result.content[1], {
      type: "image",
      data: "/9j/2Q==",
      mimeType: "image/jpeg",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
