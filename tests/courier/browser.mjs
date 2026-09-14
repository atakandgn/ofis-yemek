// Start Vite on :4173 and a headless Chrome with --remote-debugging-port=9333.
// Uses native CDP/WebSocket: no additional test dependency or real API writes.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

const debugUrl = process.env.COURIER_CDP_URL ?? "http://127.0.0.1:9333";
const appUrl = process.env.COURIER_TEST_URL ?? "http://127.0.0.1:4173/tests/courier/";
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
  await writeFile(`/tmp/courier-${name}.png`, Buffer.from(shot.data, "base64"));
}
async function open(boost = "ayran") {
  await send("Page.navigate", { url: `${appUrl}?boost=${boost}&scripted=1` });
  await send("Page.bringToFront");
  await waitFor("Boolean(document.body)");
  await waitFor("document.body.innerText.includes('HAZIR')");
  assert.equal(await evaluate("window.courierTest.scoreCalls.length"), 0);
  await waitFor("!document.querySelector('[aria-label=\"Sol şeride geç\"]')?.disabled");
}

try {
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 900, height: 950, deviceScaleFactor: 1, mobile: false });
  if (process.argv.includes("--smoke")) {
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await open();
    await click("Oyun sesini aç");
    await waitFor("Boolean(document.querySelector('[aria-label=\"Oyun sesini kapat\"]'))");
    await click("Oyun sesini kapat");
    await evaluate("Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange'))");
    await waitFor("document.body.innerText.includes('Mola verildi')");
    const paused = await evaluate("document.body.innerText");
    await delay(1000);
    assert.equal(await evaluate("document.body.innerText"), paused);
    await evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))");
    assert.ok(await evaluate("document.body.innerText.includes('Mola verildi')"));
    await click("Devam et");
    await waitFor("!document.querySelector('[aria-label=\"Sol şeride geç\"]')?.disabled");
    await screenshot("reduced-motion");
    await evaluate("document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()");
    await waitFor("document.body.innerText.includes('3D oyun açılamadı')");
    assert.equal(await evaluate("window.courierTest.scoreCalls.length"), 0);
    assert.equal(errors.length, 0, JSON.stringify(errors));
    console.log("✅ Smoke: reduced motion, sound toggle, visibility pause with explicit resume, graphics context loss, no score or uncaught errors.");
  } else {
  await open();
  await screenshot("desktop");
  assert.ok(await evaluate("document.querySelector('canvas')?.width > 0"));
  await click("Oyunu duraklat");
  const paused = await evaluate("document.body.innerText");
  await delay(700);
  assert.equal(await evaluate("document.body.innerText"), paused);
  await click("Devam et");
  await evaluate("window.dispatchEvent(new Event('blur'))");
  await waitFor("document.body.innerText.includes('Mola verildi')");
  await click("Devam et");
  await press(" ", "Space");
  await waitFor("document.body.innerText.includes('Trafik dondu')");
  await press("ArrowRight");
  await waitFor("document.body.innerText.includes('Test: skor servisi çevrimdışı')", 20000);
  assert.equal(await evaluate("window.courierTest.scoreCalls.length"), 1);
  assert.ok(await evaluate("window.courierTest.scoreCalls[0].rawScore < 90"));
  await screenshot("crash");
  await click("Tekrar Oyna");
  await waitFor("document.body.innerText.includes('HAZIR')");
  await click("Oyunu Geç");
  await delay(1000);
  assert.equal(await evaluate("window.courierTest.scoreCalls.length"), 1);
  console.log("✅ Desktop: WebGL, StrictMode countdown, pause, freeze, lane collision, single score, retry and early exit.");

  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await open("doner");
  await screenshot("mobile");
  const rect = await evaluate("(() => { const r=document.querySelector('[aria-label^=\"Kurye sürüş\"]').getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; })()");
  const y = rect.y + rect.height * 0.7;
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: rect.x + rect.width * 0.3, y }] });
  await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: rect.x + rect.width * 0.8, y }] });
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await waitFor("document.body.innerText.includes('Zırh çarpışmayı kurtardı')", 15000);
  await waitFor("document.body.innerText.includes('Test: skor servisi çevrimdışı')", 12000);
  assert.equal(await evaluate("window.courierTest.scoreCalls.length"), 1);
  console.log("✅ Mobile: touch swipe, shield consumed once, second collision ends run.");

  await send("Emulation.setDeviceMetricsOverride", { width: 900, height: 950, deviceScaleFactor: 1, mobile: false });
  await open("doner");
  console.log("Driving the moving-traffic route and collecting powers…");
  await waitFor("document.body.innerText.includes('ÇEVİKLİK · 6 SANİYE!')", 18000);
  await screenshot("agility-pickup");
  await waitFor("document.body.innerText.includes('DONDURMA YÜKLENDİ!')", 18000);
  await press(" ", "Space");
  await waitFor("document.body.innerText.includes('Trafik dondu')");
  await screenshot("collected-freeze");
  await waitFor("document.body.innerText.includes('Karşıdan araç geliyor!')", 25000);
  await screenshot("oncoming-traffic");
  await waitFor("document.body.innerText.includes('YOĞUN SAAT')", 20000);
  const speed = await evaluate("Number(Array.from(document.querySelectorAll('p')).find(p => p.textContent === 'km/sa').previousElementSibling.textContent)");
  assert.ok(speed > 180, `The bike should accelerate significantly: ${speed}`);
  await screenshot("rush-hour");
  await waitFor("document.body.innerText.includes('TESLİM EDİLDİ!')", 80000);
  await screenshot("delivery");
  await waitFor("document.body.innerText.includes('Test: skor servisi çevrimdışı')");
  assert.equal(await evaluate("window.courierTest.scoreCalls.length"), 1);
  assert.equal(await evaluate("window.courierTest.scoreCalls[0].rawScore"), 100);
  await click("Puanı Tekrar Kaydet");
  await waitFor("window.courierTest.scoreCalls.length === 2");
  assert.equal(errors.length, 0, JSON.stringify(errors));
  console.log("✅ Full route: power collection and activation, increasing speed, oncoming traffic, delivery, 100 points and single score, no uncaught errors.");

  const injection = await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args);
    };
  ` });
  await send("Page.navigate", { url: appUrl });
  await waitFor("Boolean(document.body)");
  await waitFor("document.body.innerText.includes('3D oyun açılamadı')");
  assert.equal(await evaluate("window.courierTest.scoreCalls.length"), 0);
  await click("Diğer oyunlar");
  await waitFor("document.body.innerText.includes('Oyun kapatıldı')");
  await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: injection.identifier });
  console.log("✅ WebGL2 fallback: clear error, other-games exit, no score submitted.");
  }
} finally {
  ws.close();
  await fetch(`${debugUrl}/json/close/${target.id}`);
}
