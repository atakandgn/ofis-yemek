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
 * Yeniden paketlerken release/<hedef>/ silinmez: data/, logs/ ve ecosystem.config.cjs korunur.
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

// ── Akış ─────────────────────────────────────────────────────────────────────
console.log(`🍽️  Foody Office exe paketi → ${target}${crossBuild ? " (çapraz derleme)" : ""}, Node v${nodeVersion}`);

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

step(`${path.relative(ROOT, releaseDir)} güncelleniyor (data/ ve logs/ korunur)`);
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

Mevcut veriyle başlamak için projedeki data/database.db dosyasını bu klasördeki
data/ içine kopyalayın. Yoksa ilk açılışta boş veritabanı oluşturulur.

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
(Aynı bilgisayarda derliyorsanız: pm2 stop foody-office → npm run build:exe → pm2 restart foody-office;
 data\\, logs\\ ve ecosystem.config.cjs korunur.)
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
