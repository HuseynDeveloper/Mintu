import test from "node:test";
import assert from "node:assert/strict";
import { detectOS, isMacOS, isWindows } from "../src/core/PlatformHelper.ts";
import { TypingState } from "../src/pet/states/typing.ts";
import { XPManager } from "../src/gamification/XPManager.ts";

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

test("PlatformHelper: detects current operating system correctly", () => {
  const os = detectOS();
  assert.ok(["windows", "macos", "linux", "unknown"].includes(os));
  if (os === "windows") {
    assert.equal(isWindows(), true);
    assert.equal(isMacOS(), false);
  } else if (os === "macos") {
    assert.equal(isMacOS(), true);
    assert.equal(isWindows(), false);
  }
});

test("TypingState: sitting pose, rapid arm key tapping, and OS-aware laptop accessory", () => {
  const state = new TypingState();
  assert.equal(state.name, "typing");

  state.enter(10.0);
  const dummyContext = {
    targetPos: null,
    cursorPos: null,
    isPillMode: false,
    groundY: 140,
    walkBounds: { minX: 0, maxX: 1920 },
    walkDirection: 1,
  };

  const pose = state.update(10.25, 0.016, dummyContext);

  // Sitting pose assertions
  assert.ok(pose.bodyOffsetY >= 4);
  assert.ok(pose.bodyScaleX > 1.0);
  assert.ok(pose.bodyScaleY < 1.0);

  // Rapid arm alternating taps
  assert.notEqual(pose.leftArmOffsetY, 0);
  assert.notEqual(pose.rightArmOffsetY, 0);

  // OS-aware laptop accessory verification
  const expectedLaptop = isMacOS() ? "laptop_macos" : "laptop_windows";
  assert.equal(pose.accessory, expectedLaptop);
});

test("XPManager: Levels 5-8 unlock Detective Hat, Wizard Hat, Golden Crown, and Sunglasses", () => {
  localStorage.clear();
  const xp = new XPManager();

  // Initially Level 1 with default accessories
  assert.equal(xp.getStats().level, 1);
  assert.equal(xp.equipAccessory("detective_hat"), false);
  assert.equal(xp.equipAccessory("wizard_hat"), false);
  assert.equal(xp.equipAccessory("golden_crown"), false);
  assert.equal(xp.equipAccessory("sunglasses"), false);

  // Level 5 requires (5-1)^2 * 100 = 1600 XP
  xp.addXP(1600, "Focus milestone for Level 5");
  assert.equal(xp.getStats().level, 5);
  assert.ok(xp.getStats().unlockedAccessories.includes("detective_hat"));
  assert.equal(xp.equipAccessory("detective_hat"), true);
  assert.equal(xp.getEquippedAccessory(), "detective_hat");

  // Level 6 requires (6-1)^2 * 100 = 2500 XP (need 900 more)
  xp.addXP(900, "Focus milestone for Level 6");
  assert.equal(xp.getStats().level, 6);
  assert.ok(xp.getStats().unlockedAccessories.includes("wizard_hat"));
  assert.equal(xp.equipAccessory("wizard_hat"), true);
  assert.equal(xp.getEquippedAccessory(), "wizard_hat");

  // Level 7 requires (7-1)^2 * 100 = 3600 XP (need 1100 more)
  xp.addXP(1100, "Focus milestone for Level 7");
  assert.equal(xp.getStats().level, 7);
  assert.ok(xp.getStats().unlockedAccessories.includes("golden_crown"));
  assert.equal(xp.equipAccessory("golden_crown"), true);
  assert.equal(xp.getEquippedAccessory(), "golden_crown");

  // Level 8 requires (8-1)^2 * 100 = 4900 XP (need 1300 more)
  xp.addXP(1300, "Focus milestone for Level 8");
  assert.equal(xp.getStats().level, 8);
  assert.ok(xp.getStats().unlockedAccessories.includes("sunglasses"));
  assert.equal(xp.equipAccessory("sunglasses"), true);
  assert.equal(xp.getEquippedAccessory(), "sunglasses");
});
