import assert from "node:assert/strict";
import { WHEEL_VOLUME_MULTIPLIERS } from "./useRewardWheelAudio.js";

assert.ok(WHEEL_VOLUME_MULTIPLIERS.low < WHEEL_VOLUME_MULTIPLIERS.medium);
assert.ok(WHEEL_VOLUME_MULTIPLIERS.medium < WHEEL_VOLUME_MULTIPLIERS.high);
assert.ok(0.055 * WHEEL_VOLUME_MULTIPLIERS.medium >= 0.05);
assert.ok(0.055 * WHEEL_VOLUME_MULTIPLIERS.medium <= 0.06);

console.log("✅ Çark ses seviyesi testleri geçti");
