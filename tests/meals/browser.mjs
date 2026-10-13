// Start Vite on :4173 and a headless Chrome with --remote-debugging-port=9333.
// Uses native CDP/WebSocket: no additional test dependency or real API writes.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

const debugUrl = process.env.COURIER_CDP_URL ?? "http://127.0.0.1:9333";
const appUrl = "http://127.0.0.1:4173/tests/meals/";
const target = await (await fetch(`${debugUrl}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
const pending = new Map();
const errors = [];
let nextId = 0;
ws.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails);
  if (pending.has(message.id)) {
    const request = pending.get(message.id);
    pending.delete(message.id);
    clearTimeout(request.timer);
    if (message.error) request.reject(new Error(JSON.stringify(message.error)));
    else request.resolve(message.result);
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++nextId;
  const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 15000);
  pending.set(id, { resolve, reject, timer });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
};
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(expression, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await evaluate(expression)) return;
    await delay(150);
  }
  throw new Error(`Timed out: ${expression}\n${await evaluate("document.body.innerText")}`);
}
const click = (label) => evaluate(`Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === ${JSON.stringify(label)} || b.textContent.trim() === ${JSON.stringify(label)})?.click()`);
const press = async (key, code = key) => {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key, code });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key, code });
};
async function screenshot(name) {
  const shot = await send("Page.captureScreenshot", { format: "png" });
  await writeFile(`/tmp/meals-${name}.png`, Buffer.from(shot.data, "base64"));
}

try {
  await send("Runtime.enable"); await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1000, height: 1100, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: appUrl }); await send("Page.bringToFront");
  await waitFor("Boolean(document.querySelector('details'))");
  assert.ok(await evaluate("document.body.innerText.includes('25.00') && !document.body.innerText.includes('999')"));
  await evaluate("document.querySelector('details summary').click()");
  await evaluate("document.querySelector('input[value=\"5\"]').click(); document.querySelector('textarea').focus()");
  await send("Input.insertText", { text: "Lezzetli ve sıcak geldi." });
  await click("Değerlendirmeyi gönder");
  await waitFor("document.body.innerText.includes('Değerlendirmen kaydedildi')");
  assert.deepEqual(await evaluate("window.mealTest.calls[0]"), { rating: 5, comment: "Lezzetli ve sıcak geldi." });
  await evaluate("document.querySelector('input[value=\"3\"]').click()");
  await click("Değerlendirmeyi güncelle");
  await waitFor("document.body.innerText.includes('3/5 verdin')");
  assert.equal(await evaluate("window.mealTest.calls.length"), 2);
  await evaluate("window.mealTest.fail = true");
  await click("Değerlendirmeyi güncelle");
  await waitFor("document.body.innerText.includes('Test bağlantı hatası')");
  await evaluate("window.mealTest.fail = false");
  await click("Değerlendirmeyi güncelle");
  await waitFor("document.body.innerText.includes('Değerlendirmen kaydedildi')");
  await screenshot("desktop");
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await evaluate("document.documentElement.classList.add('dark')");
  await delay(400);
  await screenshot("mobile-dark");
  assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
  assert.equal(await evaluate("getComputedStyle(document.querySelector('textarea')).backgroundColor"), "rgb(24, 24, 27)");
  assert.equal(errors.length, 0, JSON.stringify(errors));
  console.log("✅ Meal UI: saved totals, rating/comment submission, editing, failure/retry, compiled CSS and mobile dark mode.");
} finally {
  ws.close();
  await fetch(`${debugUrl}/json/close/${target.id}`);
}
