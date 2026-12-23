export const furnitureSetUri = "ui://airtable/furniture-set-confirmation-v1";

export const furnitureSetHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body { font: 14px system-ui, sans-serif; color: var(--color-text-primary, #222); background: var(--color-background-primary, #fff); margin: 0; padding: 14px; }
h2 { font-size: 16px; margin: 0 0 8px; }
p { line-height: 1.4; }
button { padding: 10px 16px; margin-top: 8px; font: inherit; }
</style></head><body>
<h2 id="title">Preparing furniture set</h2>
<p>Confirm to send all product photographs for this set to the conversation. No furniture preview is shown.</p>
<button id="send" disabled>OK, use this set</button>
<p id="status" role="status">Loading the set...</p>
<script>
const title = document.getElementById("title");
const button = document.getElementById("send");
const status = document.getElementById("status");
const batchLimit = 8 * 1024 * 1024;
const totalLimit = 64 * 1024 * 1024;
let set = null;
let host = null;
let stage = "ready";
let requestId = 0;
const pending = new Map();
function request(method, params, timeout = 30000) {
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("ChatGPT did not respond in time."));
    }, timeout);
    pending.set(id, {resolve, reject, timer});
    window.parent.postMessage({jsonrpc: "2.0", id, method, params}, "*");
  });
}
function setStatus(text) { status.textContent = text; }
function refresh() {
  if (!set) return;
  const count = set.items.reduce((sum, item) => sum + item.pictures.length, 0);
  const issues = set.items.filter(item => item.issue);
  title.textContent = set.name + " (" + set.items.length + " items, " + count + " images)";
  button.disabled = !host || stage !== "ready" || !count || issues.length > 0;
  if (stage === "sent") setStatus("ChatGPT accepted the images. Generator use still needs verification.");
  else if (stage === "sending") setStatus("A previous send may still be in progress. Check the conversation before trying again.");
  else if (stage === "failed") setStatus("The previous attempt failed or its outcome is unknown. Check the conversation before opening another card.");
  else if (issues.length) setStatus(issues.length + " item(s) have missing or unsupported images. Resolve the issues listed in the tool result before confirming.");
  else if (!count) setStatus("No images are available for this set.");
  else if (host) setStatus("Ready for your confirmation.");
}
window.addEventListener("message", event => {
  if (event.source !== window.parent || !event.data) return;
  const message = event.data;
  if (message.method === "ui/notifications/tool-result") {
    if (message.params && message.params._meta && message.params._meta.furnitureSet) {
      set = message.params._meta.furnitureSet;
      refresh();
    } else {
      setStatus("The set could not be loaded. Check the tool result for details.");
    }
  }
  if (!pending.has(message.id)) return;
  const callback = pending.get(message.id);
  pending.delete(message.id);
  clearTimeout(callback.timer);
  if (message.error) callback.reject(new Error(message.error.message || "ChatGPT rejected the request."));
  else callback.resolve(message.result);
});
async function saveStage(value) {
  if (!host.hostCapabilities || !host.hostCapabilities.viewState || host.hostCapabilities.viewState.readOnly) return false;
  await request("ui/set-view-state", {state: {stage: value}});
  return true;
}
request("ui/initialize", {
  protocolVersion: "2026-01-26",
  appInfo: {name: "Furniture set confirmation", version: "1.0.0"},
  appCapabilities: {}
}).then(result => {
  host = result;
  const saved = result.hostContext && result.hostContext.viewState;
  if (saved && ["sending", "sent", "failed"].includes(saved.stage)) stage = saved.stage;
  window.parent.postMessage({jsonrpc: "2.0", method: "ui/notifications/initialized", params: {}}, "*");
  refresh();
}).catch(error => { setStatus("Could not connect to ChatGPT: " + error.message); });
button.addEventListener("click", async () => {
  if (button.disabled) return;
  stage = "sending";
  button.disabled = true;
  let sending = false;
  try {
    await saveStage("sending");
    const entries = set.items.flatMap(item => item.pictures.map(picture => ({item, picture})));
    if (entries.reduce((sum, entry) => sum + (entry.picture.size || 0), 0) > totalLimit) {
      throw new Error("The set exceeds the 64 MiB image handoff limit.");
    }
    const batches = [];
    let batch = [];
    let batchSize = 0;
    for (const entry of entries) {
      const size = entry.picture.size;
      if (batch.length && (batch.length === 10 || size === null || batchSize + size > batchLimit)) {
        batches.push(batch);
        batch = [];
        batchSize = 0;
      }
      batch.push(entry);
      batchSize += size === null ? batchLimit : size;
    }
    if (batch.length) batches.push(batch);
    const content = [{
      type: "text",
      text: "I confirmed the furniture set " + set.name + ". All " + entries.length + " images below are product references. Use the actual images with the property photograph when supported. Do not claim the image generator used them unless verified."
    }];
    let totalBytes = 0;
    for (const [index, group] of batches.entries()) {
      setStatus("Downloading furniture images (" + (index + 1) + " of " + batches.length + " batches)...");
      const result = await request("tools/call", {
        name: "fetch_furniture_set_images",
        arguments: {baseId: set.baseId, images: group.map(entry => ({itemId: entry.item.id, pictureId: entry.picture.id}))}
      }, 120000);
      if (result.isError) throw new Error(result.content && result.content[0] && result.content[0].text || "Image batch failed.");
      const pictures = result._meta && result._meta.pictures;
      if (!Array.isArray(pictures) || pictures.length !== group.length) throw new Error("ChatGPT did not return the complete image batch.");
      for (let i = 0; i < group.length; i++) {
        const {item, picture: expected} = group[i];
        const picture = pictures[i];
        if (picture.itemId !== item.id || picture.id !== expected.id || picture.mimeType !== expected.mimeType ||
            typeof picture.data !== "string" || !picture.data.length) {
          throw new Error("An image changed or was missing during retrieval: " + item.name + " / " + expected.filename);
        }
        totalBytes += Math.floor(picture.data.length * 3 / 4) -
          (picture.data.endsWith("==") ? 2 : picture.data.endsWith("=") ? 1 : 0);
        if (totalBytes > totalLimit) throw new Error("The set exceeds the 64 MiB image handoff limit; no images were sent.");
        content.push({type: "text", text: item.name + " - " + expected.filename + " - " +
          item.placements.map(p => (p.code || "no code") + " (quantity " + (p.quantity === null ? "unspecified" : p.quantity) + ")").join(", ")});
        content.push({type: "image", data: picture.data, mimeType: picture.mimeType});
      }
    }
    setStatus("Sending all " + entries.length + " images to the conversation...");
    sending = true;
    await request("ui/message", {role: "user", content}, 120000);
    stage = "sent";
    try {
      const saved = await saveStage("sent");
      setStatus("ChatGPT accepted the images. Generator use still needs verification." +
        (saved ? "" : " Reopening this card may allow another send; check the conversation first."));
    } catch (error) {
      setStatus("ChatGPT accepted the images, but confirmation state could not be saved. Check the conversation before sending again. " + error.message);
    }
  } catch (error) {
    stage = "failed";
    try { await saveStage("failed"); }
    catch (saveError) {
      setStatus("Attempt and saved-state outcomes are uncertain. Check the conversation before trying again. " + saveError.message);
      return;
    }
    setStatus((sending ? "Send failed or its outcome is unknown. Check the conversation. " : "No images were sent. ") + error.message);
  }
});
</script></body></html>`;
