const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const rootDir = path.resolve(__dirname, "..");
const releaseDir = path.join(rootDir, "release-packages", "v0.2.5");
const macosDir = path.join(releaseDir, "macos");
const githubDir = path.join(releaseDir, "github");
const websiteDir = path.join(releaseDir, "website");
const stageDir = "D:\\mintu-target\\macos_stage_025";

for (const d of [macosDir, githubDir, websiteDir]) {
  fs.mkdirSync(d, { recursive: true });
}

if (fs.existsSync(stageDir)) {
  fs.rmSync(stageDir, { recursive: true, force: true });
}
fs.mkdirSync(stageDir, { recursive: true });

function copyFiltered(src, dest, excludeDirs = new Set(["target", "node_modules"])) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    const base = path.basename(src);
    if (excludeDirs.has(base)) return;
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyFiltered(path.join(src, entry), path.join(dest, entry), excludeDirs);
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

const dirsToInclude = ["dist", "src", "public", "icons"];
for (const dir of dirsToInclude) {
  const s = path.join(rootDir, dir);
  if (fs.existsSync(s)) copyFiltered(s, path.join(stageDir, dir));
}

// Copy src-tauri excluding build target & windows log files
copyFiltered(
  path.join(rootDir, "src-tauri"),
  path.join(stageDir, "src-tauri"),
  new Set(["target", "gen", "node_modules"])
);
for (const f of ["err.txt", "out.txt"]) {
  const p = path.join(stageDir, "src-tauri", f);
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

const filesToInclude = [
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vite.config.ts",
  "index.html",
  "MACOS_BUILD_GUIDE.md",
  "README.md",
  "LICENSE",
  ".gitignore",
];
for (const f of filesToInclude) {
  const s = path.join(rootDir, f);
  if (fs.existsSync(s)) fs.copyFileSync(s, path.join(stageDir, f));
}

// Convenience one-command macOS build helper (LF line endings)
fs.writeFileSync(
  path.join(stageDir, "build_macos.sh"),
  [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    'cd "$(dirname "$0")"',
    "npm install",
    "npm run tauri build",
    'echo "Built Mintu v0.2.5 under src-tauri/target/release/bundle/"',
    "",
  ].join("\n"),
  "utf8"
);

const outMacZip = path.join(macosDir, "Mintu-v0.2.5-macOS.zip");
const ghMacZip = path.join(githubDir, "Mintu-v0.2.5-macOS.zip");
const webMacZip = path.join(websiteDir, "Mintu-v0.2.5-macOS.zip");

if (fs.existsSync(outMacZip)) fs.unlinkSync(outMacZip);
execSync(
  `powershell -NoProfile -Command "Compress-Archive -Path '${stageDir}\\*' -DestinationPath '${outMacZip}' -Force"`,
  { stdio: "inherit" }
);

fs.copyFileSync(outMacZip, ghMacZip);
fs.copyFileSync(outMacZip, webMacZip);

function sha256(filePath) {
  const h = crypto.createHash("sha256");
  h.update(fs.readFileSync(filePath));
  return h.digest("hex");
}

// Update SHA256SUMS.txt in github/ and version.json in website/
const ghFiles = [
  "Mintu_0.2.5_x64-setup.exe",
  "Mintu_0.2.5_x64_en-US.msi",
  "Mintu-v0.2.5-windows-x64-portable.zip",
  "Mintu-v0.2.5-macOS.zip",
];
const sums =
  ghFiles
    .filter((n) => fs.existsSync(path.join(githubDir, n)))
    .map((n) => `${sha256(path.join(githubDir, n))}  ${n}`)
    .join("\n") + "\n";
fs.writeFileSync(path.join(githubDir, "SHA256SUMS.txt"), sums, "utf8");

const vJsonPath = path.join(websiteDir, "version.json");
if (fs.existsSync(vJsonPath)) {
  const manifest = JSON.parse(fs.readFileSync(vJsonPath, "utf8"));
  manifest.macosSourceBundle = {
    file: "Mintu-v0.2.5-macOS.zip",
    sizeBytes: fs.statSync(webMacZip).size,
    sha256: sha256(webMacZip),
  };
  fs.writeFileSync(vJsonPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
}

fs.rmSync(stageDir, { recursive: true, force: true });
console.log("Created macOS bundle:", outMacZip);
