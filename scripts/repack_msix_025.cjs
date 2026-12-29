const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const rootDir = path.resolve(__dirname, "..");
const makeappx =
  "D:\\.nuget\\packages\\microsoft.windows.sdk.buildtools\\10.0.26100.1742\\bin\\10.0.26100.0\\x64\\makeappx.exe";
const sourceMsix =
  "C:\\Users\\TT_S\\OneDrive\\Desktop\\722PixelGroup.Mintu-DesktopCompanion_0.2.4.1_x64__844g808zq86em.msix";
const releaseDir = path.join(rootDir, "release-packages", "v0.2.5");
const githubDir = path.join(releaseDir, "github");
const storeDir = path.join(releaseDir, "microsoft-store");
const websiteDir = path.join(releaseDir, "website");
const tempDir = "D:\\mintu-target\\msix_build_025";

for (const d of [githubDir, storeDir, websiteDir]) {
  fs.mkdirSync(d, { recursive: true });
}

const sourceExe = "D:\\mintu-target\\release\\mintu.exe";
const sourceNsis = "D:\\mintu-target\\release\\bundle\\nsis\\Mintu_0.2.5_x64-setup.exe";
const sourceMsi = "D:\\mintu-target\\release\\bundle\\msi\\Mintu_0.2.5_x64_en-US.msi";

function sha256(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

// 1. GitHub Releases files
const ghSetup = path.join(githubDir, "Mintu_0.2.5_x64-setup.exe");
const ghMsi = path.join(githubDir, "Mintu_0.2.5_x64_en-US.msi");
const ghPortableZip = path.join(githubDir, "Mintu-v0.2.5-windows-x64-portable.zip");
fs.copyFileSync(sourceNsis, ghSetup);
fs.copyFileSync(sourceMsi, ghMsi);

// Create portable zip (contains mintu.exe)
const portableStage = "D:\\mintu-target\\portable_stage_025";
if (fs.existsSync(portableStage)) fs.rmSync(portableStage, { recursive: true, force: true });
fs.mkdirSync(portableStage, { recursive: true });
fs.copyFileSync(sourceExe, path.join(portableStage, "mintu.exe"));
if (fs.existsSync(ghPortableZip)) fs.unlinkSync(ghPortableZip);
execSync(
  `powershell -NoProfile -Command "Compress-Archive -Path '${portableStage}\\*' -DestinationPath '${ghPortableZip}' -Force"`,
  { stdio: "inherit" }
);

const sums = [
  `${sha256(ghSetup)}  Mintu_0.2.5_x64-setup.exe`,
  `${sha256(ghMsi)}  Mintu_0.2.5_x64_en-US.msi`,
  `${sha256(ghPortableZip)}  Mintu-v0.2.5-windows-x64-portable.zip`,
].join("\n") + "\n";
fs.writeFileSync(path.join(githubDir, "SHA256SUMS.txt"), sums, "utf8");

// 2. Website download files + version manifest
const webSetup = path.join(websiteDir, "Mintu-Setup-v0.2.5.exe");
const webPortable = path.join(websiteDir, "Mintu-Portable-v0.2.5-win64.zip");
fs.copyFileSync(sourceNsis, webSetup);
fs.copyFileSync(ghPortableZip, webPortable);
fs.writeFileSync(
  path.join(websiteDir, "version.json"),
  JSON.stringify(
    {
      version: "0.2.5",
      releasedAt: new Date().toISOString(),
      installer: {
        file: "Mintu-Setup-v0.2.5.exe",
        sizeBytes: fs.statSync(webSetup).size,
        sha256: sha256(webSetup),
      },
      portable: {
        file: "Mintu-Portable-v0.2.5-win64.zip",
        sizeBytes: fs.statSync(webPortable).size,
        sha256: sha256(webPortable),
      },
    },
    null,
    2
  ) + "\n",
  "utf8"
);

// 3. Microsoft Store MSIX 0.2.5.0
const targetMsix = path.join(
  storeDir,
  "722PixelGroup.Mintu-DesktopCompanion_0.2.5.0_x64__844g808zq86em.msix"
);
if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
execSync(`"${makeappx}" unpack /p "${sourceMsix}" /d "${tempDir}" /o`, { stdio: "inherit" });

const manifestPath = path.join(tempDir, "AppxManifest.xml");
let manifest = fs.readFileSync(manifestPath, "utf8");
manifest = manifest.replace(/Version="[0-9.]+"/, 'Version="0.2.5.0"');
fs.writeFileSync(manifestPath, manifest, "utf8");

const targetExe = path.join(tempDir, "VFS", "Profile", "mintu-space", "Mintu", "mintu.exe");
fs.copyFileSync(sourceExe, targetExe);

for (const oldMeta of ["AppxBlockMap.xml", "AppxSignature.p7x", "[Content_Types].xml"]) {
  const p = path.join(tempDir, oldMeta);
  if (oldMeta !== "[Content_Types].xml" && fs.existsSync(p)) {
    fs.unlinkSync(p);
  }
}

execSync(`"${makeappx}" pack /d "${tempDir}" /p "${targetMsix}" /o`, { stdio: "inherit" });
fs.rmSync(tempDir, { recursive: true, force: true });
fs.rmSync(portableStage, { recursive: true, force: true });

console.log("All 3 distribution packages built successfully under:", releaseDir);
