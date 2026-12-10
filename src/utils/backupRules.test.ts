import assert from "node:assert/strict";
import { parseBackupDate, planBackups } from "./backupRules.js";

const now = new Date("2026-12-10T09:00:00Z");

// Hiç yedek yok → bugünün yedeği alınır.
assert.deepEqual(planBackups([], now), { create: "database_2026-12-10.db", remove: [] });

// Son yedek 3 gün önce → yeni yedek yok.
assert.deepEqual(planBackups(["database_2026-12-07.db"], now), { create: null, remove: [] });

// Son yedek tam 7 gün önce → yeni yedek alınır.
assert.equal(planBackups(["database_2026-12-03.db"], now).create, "database_2026-12-10.db");

// Eski biçimdeki dosya adı da tanınır.
assert.ok(parseBackupDate("database_2026-02-24_11-28-15.db"));
assert.equal(parseBackupDate("notes.txt"), null);

// 45 günden eski olanlar silinir, yenileri kalır.
const mixed = planBackups(
  ["database_2026-12-05.db", "database_2026-11-01.db", "database_2026-10-01.db", "database_2026-09-01_08-00-00.db"],
  now,
);
assert.equal(mixed.create, null);
assert.deepEqual(mixed.remove.sort(), ["database_2026-09-01_08-00-00.db", "database_2026-10-01.db"]);

// Sunucu uzun süre kapalıydı: tüm yedekler çok eski → yeni yedek alınır, eskiler silinir.
const stale = planBackups(["database_2026-06-01.db", "database_2026-05-01.db"], now);
assert.equal(stale.create, "database_2026-12-10.db");
assert.deepEqual(stale.remove.sort(), ["database_2026-05-01.db", "database_2026-06-01.db"]);

// Tek yedek 4 gün önce alınmış → hiçbir şey yapılmaz.
const keepNewest = planBackups(["database_2026-01-01.db"], new Date("2026-01-05T00:00:00Z"));
assert.deepEqual(keepNewest, { create: null, remove: [] });

// Bugünün yedeği zaten var → yeni yedek yok, yalnızca 45 günü geçen silinir.
const onlyOld = planBackups(["database_2026-12-10.db", "database_2026-01-01.db"], new Date("2026-12-10T23:00:00Z"));
assert.deepEqual(onlyOld, { create: null, remove: ["database_2026-01-01.db"] });

// Bozuk/ilgisiz dosyalara dokunulmaz.
assert.deepEqual(planBackups(["README.md", "database_2026-12-09.db"], now), { create: null, remove: [] });

console.log("✅ Yedekleme kuralı testleri başarılı");
