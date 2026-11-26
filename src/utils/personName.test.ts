import assert from "node:assert/strict";
import {
  hasCompleteIdentity,
  normalizePersonName,
  validatePersonName,
} from "./personName.js";

assert.equal(normalizePersonName("  Ayşe   Nur  "), "Ayşe Nur");
assert.deepEqual(validatePersonName("Çağrı", "Ad"), {
  valid: true,
  value: "Çağrı",
});
assert.deepEqual(validatePersonName("  Mehmet   Ali ", "Ad"), {
  valid: true,
  value: "Mehmet Ali",
});
assert.equal(hasCompleteIdentity({ name: "İrem", surname: "Öztürk" }), true);

for (const value of ["", "   ", "Ali2", "Ali🙂", "Anne-Marie", "O'Neil", "Ali.", "Ali\tVeli", "Ali\nVeli"]) {
  assert.equal(
    validatePersonName(value, "Ad").valid,
    false,
    `${JSON.stringify(value)} reddedilmeliydi`,
  );
}
assert.equal(validatePersonName("A".repeat(51), "Ad").valid, false);
assert.equal(hasCompleteIdentity({ name: "Ali", surname: "" }), false);

console.log("✅ Ad-soyad doğrulama testleri başarılı");
