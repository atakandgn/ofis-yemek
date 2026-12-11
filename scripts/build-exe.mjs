#!/usr/bin/env node
/**
 * Foody Office'i tek çalıştırılabilir dosyaya paketler (Node "Single Executable Application").
 *
 *   npm run build:exe            # bu bilgisayarın sistemi için (Linux'ta foody-office, Windows'ta foody-office.exe)
 *   npm run build:exe:win        # Windows x64 için foody-office.exe (Linux'tan da üretilebilir)
 *
 * Çıktı: release/<hedef>/
 *   foody-office(.exe)    Node + sunucunun tamamı tek dosyada
 *   better_sqlite3.node   SQLite'ın yerel bileşeni (exe'ye gömülemez, yanında durmalı)
 *   dist/                 derlenmiş arayüz
 *   ecosystem.config.cjs  pm2 ayarı
 *   OKUBENI.txt           kurulum adımları
 * Veritabanı exe'nin yanındaki data/ klasöründe tutulur (yoksa ilk açılışta oluşturulur).
 * Yeniden paketlerken release/<hedef>/ silinmez: logs/ ve ecosystem.config.cjs korunur.
 *
 * Veritabanı: projedeki data/database.db her paketlemede release/<hedef>/data/ içine kopyalanır
 * (SQLite yedekleme API'siyle; dev sunucusu yazarken bile tutarlı). Orada zaten bir veritabanı varsa
 * önce data/backup/build-oncesi_<tarih>.db olarak saklanır. Exe o veritabanını kullanırken
 * (çalışıyorken) paketleme durur. Canlı veritabanına dokunmamak için: npm run build:exe -- --keep-db
 *
 * Başka sistem için üretirken (ör. Linux'tan Windows) nodejs.org'dan aynı sürümün node.exe'si ve
 * GitHub'dan better-sqlite3'ün hazır Windows bileşeni indirilir; SHA256 / sürüm eşleşmesi denetlenir.
 * İndirilenler release/.cache/ altında saklanır.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(ROOT, "package.json"));
const SEA_FUSE = "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2";
const POSTJECT = "postject@1.0.0-alpha.6";

// ── Hedef ────────────────────────────────────────────────────────────────────
const hostTarget = `${process.platform === "win32" ? "win" : process.platform}-${process.arch}`;
const targetArg = process.argv.indexOf("--target");
const target = targetArg > -1 ? process.argv[targetArg + 1] : hostTarget;
const SUPPORTED = ["win-x64", "linux-x64"];
if (!SUPPORTED.includes(target)) {
  fail(`Desteklenmeyen hedef: ${target}. Seçenekler: ${SUPPORTED.join(", ")}`);
}
const isWin = target.startsWith("win");
const crossBuild = target !== hostTarget;
const exeName = isWin ? "foody-office.exe" : "foody-office";
const nodeVersion = process.versions.node;
const nodeAbi = process.versions.modules;

const releaseDir = path.join(ROOT, "release", target);
const keepDb = process.argv.includes("--keep-db");
const sourceDb = path.join(ROOT, "data", "database.db");
const releaseDb = path.join(releaseDir, "data", "database.db");
const workDir = path.join(ROOT, "release", ".build", target);
const cacheDir = path.join(ROOT, "release", ".cache");

function fail(message) {
  console.error(`\n❌ ${message}`);
  process.exit(1);
}

function step(message) {
  console.log(`\n▶ ${message}`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", cwd: ROOT, shell: process.platform === "win32", ...options });
  if (result.status !== 0) fail(`Komut başarısız: ${command} ${args.join(" ")}`);
}

async function download(url, file) {
  if (fs.existsSync(file)) return file;
  console.log(`  indiriliyor: ${url}`);
  const response = await fetch(url);
  if (!response.ok) fail(`İndirilemedi (${response.status}): ${url}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.part`, Buffer.from(await response.arrayBuffer()));
  fs.renameSync(`${file}.part`, file);
  return file;
}

const sha256 = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

// ── Node çalıştırılabilir dosyası ───────────────────────────────────────────
async function nodeBinary() {
  if (!crossBuild) return process.execPath;
  // Blob bu makinedeki Node ile üretildiği için hedefte de birebir aynı sürüm kullanılmalı.
  const base = `https://nodejs.org/dist/v${nodeVersion}`;
  const remotePath = isWin ? `${target}/node.exe` : null;
  if (!remotePath) fail(`${target} için Node indirme tanımlı değil; bu hedefi o sistemde derleyin.`);
  const file = await download(`${base}/${remotePath}`, path.join(cacheDir, `node-v${nodeVersion}-${target}${isWin ? ".exe" : ""}`));
  const sums = await (await fetch(`${base}/SHASUMS256.txt`)).text();
  const expected = sums.split("\n").find((line) => line.trim().endsWith(` ${remotePath}`))?.split(/\s+/)[0];
  if (!expected) fail(`SHASUMS256.txt içinde ${remotePath} bulunamadı`);
  if (sha256(file) !== expected) {
    fs.rmSync(file);
    fail(`node.exe SHA256 eşleşmedi; dosya silindi, tekrar deneyin.`);
  }
  console.log(`  node v${nodeVersion} (${target}) SHA256 doğrulandı`);
  return file;
}

// ── better-sqlite3 yerel bileşeni ───────────────────────────────────────────
async function sqliteBinding() {
  const pkgDir = path.dirname(require.resolve("better-sqlite3/package.json"));
  if (!crossBuild) {
    const local = path.join(pkgDir, "build", "Release", "better_sqlite3.node");
    if (!fs.existsSync(local)) fail("better_sqlite3.node bulunamadı; önce `npm ci` çalıştırın.");
    return local;
  }
  const version = require("better-sqlite3/package.json").version;
  const platform = isWin ? "win32" : "linux";
  const arch = target.split("-")[1];
  const name = `better-sqlite3-v${version}-node-v${nodeAbi}-${platform}-${arch}`;
  const tarball = await download(
    `https://github.com/WiseLibs/better-sqlite3/releases/download/v${version}/${name}.tar.gz`,
    path.join(cacheDir, `${name}.tar.gz`),
  );
  const extractDir = path.join(cacheDir, name);
  fs.rmSync(extractDir, { recursive: true, force: true });
  fs.mkdirSync(extractDir, { recursive: true });
  run("tar", ["-xzf", tarball, "-C", extractDir]);
  const file = path.join(extractDir, "build", "Release", "better_sqlite3.node");
  if (!fs.existsSync(file)) fail(`${name} içinde better_sqlite3.node yok`);
  console.log(`  better-sqlite3 v${version} (Node ABI ${nodeAbi}, ${platform}-${arch})`);
  return file;
}

// ── Veritabanı ───────────────────────────────────────────────────────────────
/** Linux: dosyayı açık tutan bir süreç var mı (/proc/<pid>/fd)? Diğer sistemlerde null (bilinmiyor). */
function processesUsing(file) {
  if (process.platform !== "linux") return null;
  const target = fs.realpathSync(file);
  const pids = [];
  for (const pid of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(pid)) continue;
    let fds;
    try {
      fds = fs.readdirSync(`/proc/${pid}/fd`);
    } catch {
      continue; // başka kullanıcının süreci ya da çoktan bitti
    }
    for (const fd of fds) {
      try {
        if (fs.readlinkSync(`/proc/${pid}/fd/${fd}`) === target) {
          pids.push(Number(pid));
          break;
        }
      } catch {
        /* yarışta kapanan fd */
      }
    }
  }
  return pids;
}

/** Yerel saatle 2026-12-11_11-22-53 (dosya adında kullanılabilir). */
const timestamp = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
};

/** Paketlemeye başlamadan: canlı veritabanı kullanımdaysa hemen dur (uzun derlemeden sonra değil). */
function assertReleaseDbFree() {
  if (keepDb || !fs.existsSync(sourceDb) || !fs.existsSync(releaseDb)) return;
  const pids = processesUsing(releaseDb);
  if (pids?.length) {
    fail(
      `${path.relative(ROOT, releaseDb)} şu an kullanımda (PID ${pids.join(", ")}): exe çalışıyor.\n` +
        `   Önce durdurun: pm2 stop foody-office (ya da açık terminalde Ctrl+C), sonra tekrar deneyin.\n` +
        `   Canlı veritabanına dokunmadan yalnızca exe'yi güncellemek için: npm run build:exe -- --keep-db`,
    );
  }
}

/** Projedeki veritabanını release/<hedef>/data/'ya kopyalar; oradakini önce yedekler. */
async function copyDatabase() {
  if (keepDb) {
    console.log("  --keep-db: release'teki veritabanına dokunulmadı.");
    return;
  }
  if (!fs.existsSync(sourceDb)) {
    console.log(`  ${path.relative(ROOT, sourceDb)} yok; exe ilk açılışta boş veritabanı oluşturacak.`);
    return;
  }
  const dataDir = path.dirname(releaseDb);
  fs.mkdirSync(dataDir, { recursive: true });

  if (fs.existsSync(releaseDb)) {
    const liveNewer = fs.statSync(releaseDb).mtimeMs > fs.statSync(sourceDb).mtimeMs;
    const backupDir = path.join(dataDir, "backup");
    fs.mkdirSync(backupDir, { recursive: true });
    // "database_" ile başlamaz: haftalık yedek kuralları (45 gün silme) bu dosyalara dokunmaz.
    const saved = path.join(backupDir, `build-oncesi_${timestamp()}.db`);
    try {
      fs.renameSync(releaseDb, saved);
    } catch (error) {
      if (["EBUSY", "EPERM", "EACCES"].includes(error?.code)) {
        fail(
          `${path.relative(ROOT, releaseDb)} kullanımda (${error.code}): exe çalışıyor. Önce pm2 stop foody-office.\n` +
            `   Canlı veritabanına dokunmadan güncellemek için: npm run build:exe -- --keep-db`,
        );
      }
      throw error;
    }
    // Yarım kalmış işlem günlüğü yeni veritabanına uygulanmasın; yedekle birlikte taşı.
    if (fs.existsSync(`${releaseDb}-journal`)) fs.renameSync(`${releaseDb}-journal`, `${saved}-journal`);
    console.log(`  önceki veritabanı saklandı: ${path.relative(ROOT, saved)}`);
    if (liveNewer) {
      console.warn(
        `\n  ⚠️  release'teki veritabanı projedekinden DAHA YENİYDİ (canlıda yazılmış veri olabilir).\n` +
          `     Üzerine projedeki kopyalandı; eski hali yukarıdaki yedekte duruyor.\n` +
          `     Canlı veriyi korumak istediyseniz: pm2 stop foody-office → yedeği data/database.db olarak geri koyun.\n` +
          `     Bir dahaki sefere: npm run build:exe -- --keep-db\n`,
      );
    }
  }

  const Database = require("better-sqlite3");
  const source = new Database(sourceDb, { readonly: true, fileMustExist: true });
  const temp = `${releaseDb}.kopyalaniyor`;
  try {
    fs.rmSync(temp, { force: true });
    await source.backup(temp);
  } finally {
    source.close();
  }
  fs.renameSync(temp, releaseDb);
  const size = (fs.statSync(releaseDb).size / 1024 / 1024).toFixed(1);
  console.log(`  ${path.relative(ROOT, sourceDb)} → ${path.relative(ROOT, releaseDb)} (${size} MB)`);
}

// ── Akış ─────────────────────────────────────────────────────────────────────
console.log(`🍽️  Foody Office exe paketi → ${target}${crossBuild ? " (çapraz derleme)" : ""}, Node v${nodeVersion}`);

assertReleaseDbFree();

if (!process.argv.includes("--skip-client")) {
  step("Arayüz derleniyor (vite build)");
  run("npm", ["run", "build:client"]);
}
if (!fs.existsSync(path.join(ROOT, "dist", "index.html"))) fail("dist/index.html yok; arayüz derlenemedi.");

fs.rmSync(workDir, { recursive: true, force: true });
fs.mkdirSync(workDir, { recursive: true });

step("Sunucu tek dosyada birleştiriliyor (esbuild)");
const esbuild = await import(require.resolve("esbuild"));
const bundle = path.join(workDir, "server.cjs");
await esbuild.build({
  entryPoints: [path.join(ROOT, "src", "server.ts")],
  outfile: bundle,
  bundle: true,
  platform: "node",
  format: "cjs",
  target: `node${nodeVersion.split(".")[0]}`,
  tsconfig: path.join(ROOT, "tsconfig.server.json"),
  // ws'nin isteğe bağlı hızlandırıcıları; yoksa ws kendi JS sürümünü kullanır.
  external: ["bufferutil", "utf-8-validate"],
  // import.meta.url yalnızca exe dışında (IS_EXE=false) okunur.
  logOverride: { "empty-import-meta": "silent" },
  legalComments: "none",
  logLevel: "warning",
});
console.log(`  ${(fs.statSync(bundle).size / 1024 / 1024).toFixed(1)} MB`);

step("SEA blob hazırlanıyor");
const blob = path.join(workDir, "sea-prep.blob");
const seaConfig = path.join(workDir, "sea-config.json");
fs.writeFileSync(
  seaConfig,
  JSON.stringify(
    {
      main: bundle,
      output: blob,
      disableExperimentalSEAWarning: true,
      // Kod önbelleği platforma özgüdür; çapraz derlemede kapalı olmalı.
      useCodeCache: !crossBuild,
      useSnapshot: false,
    },
    null,
    2,
  ),
);
run(process.execPath, ["--experimental-sea-config", seaConfig]);

step("Çalıştırılabilir dosya oluşturuluyor");
// Exe önce geçici klasörde hazırlanır; release/ ancak her şey hazır olunca güncellenir.
const builtExe = path.join(workDir, exeName);
fs.copyFileSync(await nodeBinary(), builtExe);
if (!isWin) fs.chmodSync(builtExe, 0o755);
run("npx", ["--yes", POSTJECT, builtExe, "NODE_SEA_BLOB", blob, "--sentinel-fuse", SEA_FUSE, "--overwrite"]);
const binding = await sqliteBinding();

step(`${path.relative(ROOT, releaseDir)} güncelleniyor (logs/ ve ecosystem.config.cjs korunur)`);
// release/<hedef>/ silinmez: data/ canlı veritabanını, logs/ pm2 loglarını, ecosystem.config.cjs
// kullanıcının ayarlarını tutar. Yalnızca üretilen dosyalar yenilenir.
fs.mkdirSync(releaseDir, { recursive: true });
const exe = path.join(releaseDir, exeName);
// Önce sil, sonra kopyala: üzerine yazmak (truncate) çalışan sürecin bellekteki exe/.node dosyasını
// bozar ve süreci çökertir. Silinen dosyayı Linux'ta çalışan süreç kullanmaya devam eder; Windows ise
// çalışan dosyanın silinmesine izin vermez (aşağıdaki hata mesajı).
const replaceFile = (from, to) => {
  fs.rmSync(to, { force: true });
  fs.copyFileSync(from, to);
};
try {
  replaceFile(builtExe, exe);
  replaceFile(binding, path.join(releaseDir, "better_sqlite3.node"));
} catch (error) {
  if (["EBUSY", "EPERM", "ETXTBSY", "EACCES"].includes(error?.code)) {
    fail(
      `${exeName} çalışıyor gibi görünüyor (${error.code}). Önce durdurun: pm2 stop foody-office ` +
        `(ya da açık terminalde Ctrl+C), sonra tekrar deneyin. data/ klasörüne dokunulmadı.`,
    );
  }
  throw error;
}
if (!isWin) fs.chmodSync(exe, 0o755);
fs.rmSync(path.join(releaseDir, "dist"), { recursive: true, force: true });
fs.cpSync(path.join(ROOT, "dist"), path.join(releaseDir, "dist"), { recursive: true });
fs.mkdirSync(path.join(releaseDir, "data"), { recursive: true });

step("Veritabanı kopyalanıyor");
await copyDatabase();

const ecosystemFile = path.join(releaseDir, "ecosystem.config.cjs");
if (fs.existsSync(ecosystemFile)) {
  console.log("  ecosystem.config.cjs zaten var; ayarlarınız korunmak için değiştirilmedi.");
} else fs.writeFileSync(
  ecosystemFile,
  `/**
 * pm2 ayarı (exe sürümü). Bu klasörde: pm2 start ecosystem.config.cjs && pm2 save
 * Tek örnek şart: SQLite, SSE ve Kafa Topu soketi süreç içi bellekte.
 */
const path = require("path");

module.exports = {
  apps: [
    {
      name: "foody-office",
      cwd: __dirname,
      script: path.join(__dirname, ${JSON.stringify(exeName)}),
      interpreter: "none",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "700M",
      restart_delay: 3000,
      kill_timeout: 5000,
      time: true,
      out_file: path.join(__dirname, "logs", "out.log"),
      error_file: path.join(__dirname, "logs", "error.log"),
      merge_logs: true,
      env: {
        NODE_ENV: "production",
        PORT: process.env.PORT || "3001",
        APP_TIMEZONE: "Europe/Istanbul",
        // Veritabanını başka klasörde tutmak için:
        // FOODY_DATA_DIR: ${isWin ? '"C:/FoodyData"' : '"/var/lib/foody"'},
      },
    },
  ],
};
`,
);

const run1 = isWin ? "foody-office.exe" : "./foody-office";
fs.writeFileSync(
  path.join(releaseDir, "OKUBENI.txt"),
  `FOODY OFFICE — ${target} (Node v${nodeVersion})
${"=".repeat(48)}

Bu klasörü sunucu bilgisayara olduğu gibi kopyalayın. Node.js kurulu olması GEREKMEZ
(pm2 kullanacaksanız pm2 için gerekir).

Dosyalar birlikte durmalı:
  ${exeName.padEnd(22)}sunucu (Node gömülü)
  better_sqlite3.node   veritabanı bileşeni
  dist\\                 arayüz
  data\\                 veritabanı (database.db) ve haftalık yedekler

data/database.db paketleme sırasında projedeki data/database.db'den kopyalandı.
Önceki hali (varsa) data/backup/build-oncesi_<tarih>.db olarak saklanır.

Elle çalıştırma:
  ${run1}
  Tarayıcı: http://<bu-bilgisayarın-ip-adresi>:3001

pm2 ile (çökünce yeniden başlar, loglar logs/ altında):
  npm install -g pm2
  pm2 start ecosystem.config.cjs
  pm2 save
${
  isWin
    ? `  Bilgisayar açılınca başlasın:
    npm install -g pm2-windows-startup
    pm2-startup install`
    : `  Bilgisayar açılınca başlasın: pm2 startup (yazdırdığı komutu çalıştırın), sonra pm2 save`
}

Güncelleme: pm2 stop foody-office → yeni sürümün ${exeName}, better_sqlite3.node ve dist\\
dosyalarını üzerine kopyalayın (data\\'ya dokunmayın) → pm2 restart foody-office
(Aynı bilgisayarda derliyorsanız: pm2 stop foody-office → npm run build:exe → pm2 restart foody-office.
 Projedeki veritabanı buraya kopyalanır, öncekisi data\\backup\\ altına alınır; logs\\ ve
 ecosystem.config.cjs korunur. Canlı veritabanını değiştirmemek için: npm run build:exe -- --keep-db)
${
  isWin
    ? `
Not: Windows ilk açılışta "Windows kişisel bilgisayarınızı korudu" uyarısı gösterebilir
(exe imzasız). "Ek bilgi" → "Yine de çalıştır". Güvenlik duvarı sorarsa özel ağa izin verin.
`
    : ""
}`,
);

fs.rmSync(workDir, { recursive: true, force: true });
const size = (fs.statSync(exe).size / 1024 / 1024).toFixed(0);
console.log(`\n✅ Hazır: ${path.relative(ROOT, releaseDir)}${path.sep}${exeName} (${size} MB)`);
