import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PerchState } from "../src/pet/states/perch.ts";
import { PhysicsBody } from "../src/pet/physics/Gravity.ts";
import { DanceState } from "../src/pet/states/dance.ts";
import { SkinLoader } from "../src/pet/skins/SkinLoader.ts";
import { translations } from "../src/core/i18n.ts";
import { UpdateChecker } from "../src/updater/UpdateChecker.ts";

if (typeof globalThis.localStorage === "undefined") {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      for (const k in store) delete store[k];
    },
    length: 0,
    key: () => null,
  } as unknown as Storage;
}

test("v0.2.6: Version 0.2.6 synced across package.json, tauri.conf.json, Cargo.toml & UpdateChecker", () => {
  const root = process.cwd();
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const conf = JSON.parse(fs.readFileSync(path.join(root, "src-tauri/tauri.conf.json"), "utf8"));
  const cargo = fs.readFileSync(path.join(root, "src-tauri/Cargo.toml"), "utf8");
  assert.equal(pkg.version, "0.2.6");
  assert.equal(conf.version, "0.2.6");
  assert.ok(cargo.includes('version = "0.2.6"'));
  assert.equal(UpdateChecker.CURRENT_VERSION, "0.2.6");
});

test("v0.2.6: 10-language i18n parity for all new v0.2.6 PetHub & reactivity keys", () => {
  const langs = ["az", "en", "tr", "ru", "hi", "zh", "es", "de", "ja", "vi"] as const;
  const keys = [
    "perchWindow",
    "paperPlane",
    "miniBuddyTitle",
    "buddyNone",
    "buddyFish",
    "buddyCat",
    "buddyStar",
    "customSkinBtn",
    "customSkinClear",
    "dailyRecapBtn",
    "edgeGlowToggle",
    "downloadArrived",
    "micGuardShhh",
    "batteryLowMsg",
    "chargerPluggedMsg",
    "morningHello",
    "eveningRecapTitle",
  ] as const;

  for (const lang of langs) {
    const hub = translations[lang].petHub;
    for (const k of keys) {
      assert.ok(hub[k] && hub[k].length > 0, `Missing petHub.${k} in ${lang}`);
    }
  }
});

test("v0.2.6: PerchState dangles feet playfully and PhysicsBody perches onto top window", () => {
  const perch = new PerchState();
  perch.enter(0);
  const p1 = perch.update(0.25, 0.016, {
    cursorNormX: 0.4,
    cursorNormY: -0.2,
    cursorDistance: 80,
    dragVelocityX: 0,
    dragVelocityY: 0,
    impactVelocity: 0,
  });
  assert.ok(p1.bodyOffsetY > 0);
  assert.notEqual(p1.leftFootOffsetY, p1.rightFootOffsetY);

  const phys = new PhysicsBody(200, 700, { groundY: 700 });
  phys.setPlatforms([
    { hwnd: 101, title: "VS Code", process_name: "Code.exe", x: 100, y: 240, width: 800, height: 600 },
  ]);
  assert.equal(phys.hopOntoTopWindow(true), true);
  assert.equal(phys.perchSitting, true);
  assert.ok(phys.vy < 0);
});

test("v0.2.6: Custom PNG skin persists safely and resets cleanly", () => {
  localStorage.clear();
  const sl = new SkinLoader();
  assert.equal(sl.getCustomSkinPng(), null);
  sl.setCustomSkinPng("data:image/png;base64,AAAA");
  assert.equal(sl.getCustomSkinPng(), "data:image/png;base64,AAAA");
  sl.setCustomSkinPng(null);
  assert.equal(sl.getCustomSkinPng(), null);
});

test("v0.2.6: DanceState ear swing scales cleanly with bass level", () => {
  const dance = new DanceState();
  dance.enter(0);
  const low = dance.update(0.25, 0.016, {
    cursorNormX: 0,
    cursorNormY: 0,
    cursorDistance: 100,
    dragVelocityX: 0,
    dragVelocityY: 0,
    impactVelocity: 0,
    audioBeatLevel: 0.05,
  });
  const high = dance.update(0.25, 0.016, {
    cursorNormX: 0,
    cursorNormY: 0,
    cursorDistance: 100,
    dragVelocityX: 0,
    dragVelocityY: 0,
    impactVelocity: 0,
    audioBeatLevel: 0.95,
  });
  assert.ok(Math.abs(high.leftEarRotate) > Math.abs(low.leftEarRotate));
});
