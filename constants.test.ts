import assert from "node:assert/strict";

Object.defineProperty(globalThis, "window", {
  configurable: true,
  value: { location: { origin: "http://192.168.1.25:7777" } },
});

const { API_BASE_URL } = await import("./constants");

assert.equal(API_BASE_URL, "http://192.168.1.25:7777/api");

console.log("api-config: ok");
