import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { UpdateChecker } from "../src/updater/UpdateChecker.ts";
import { QrGenerator } from "../src/modules/qr/QrGenerator.ts";
import { tryEvaluateInline } from "../src/core/InlineEvaluator.ts";
import { TypingStreakTracker } from "../src/pet/TypingStreakTracker.ts";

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

test("v0.2.5: Version consistency across package.json and UpdateChecker", () => {
  const pkg = JSON.parse(readFileSync("./package.json", "utf-8"));
  assert.strictEqual(pkg.version, "0.2.6");
  assert.strictEqual(UpdateChecker.CURRENT_VERSION, "0.2.6");

  const checker = new UpdateChecker();
  assert.strictEqual(checker.getCurrentVersion(), "0.2.6");
  assert.strictEqual(checker.compareSemver("0.2.4.1.2", "0.2.4.1"), 1);
  assert.strictEqual(checker.compareSemver("0.2.4.1", "0.2.4.1.2"), -1);
  assert.strictEqual(checker.compareSemver("0.2.4.1.2", "0.2.4.1.2"), 0);
  assert.strictEqual(checker.compareSemver("0.2.4.1.3", "0.2.4.1.2"), 1);
  assert.strictEqual(checker.compareSemver("0.2.5", "0.2.4.1.2"), 1);
});

test("Item 1 (QR Share): QR Matrix encoding and SVG generation", () => {
  const text = "https://github.com/HuseynDeveloper/Mintu";
  const matrix = QrGenerator.encode(text, "M");
  
  assert.ok(Array.isArray(matrix));
  assert.ok(matrix.length >= 21);
  assert.strictEqual(matrix.length, matrix[0].length);

  // Top-left 7x7 Finder Pattern check
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
      const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      if (isBorder || isInner) {
        assert.strictEqual(matrix[r][c], true, `Finder cell at (${r},${c}) should be dark`);
      }
    }
  }

  // Generate SVG
  const svg = QrGenerator.toSvg(text, { size: 240, margin: 4 });
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes("xmlns=\"http://www.w3.org/2000/svg\""));
  assert.ok(svg.includes("viewBox="));
  assert.ok(svg.includes("<rect"));

  // Helper strings
  const wifi = QrGenerator.wifiString("MyOffice", "pass1234");
  assert.strictEqual(wifi, "WIFI:T:WPA;S:MyOffice;P:pass1234;;");

  const fileShare = QrGenerator.fileShareString("report.pdf", 2048);
  assert.ok(fileShare.includes("report.pdf"));
  assert.ok(fileShare.includes("2.0 KB"));
});

test("Item 3 (Quick Launcher): Inline Math & Currency Evaluation for Spotlight", () => {
  // Math expressions
  assert.strictEqual(tryEvaluateInline("25 * 4 + 10"), "= 110");
  assert.strictEqual(tryEvaluateInline("120 / 4 - 5"), "= 25");
  assert.strictEqual(tryEvaluateInline("(10 + 5) * 3"), "= 45");

  // Currency & unit conversions
  assert.strictEqual(tryEvaluateInline("100 usd to azn"), "= 170.00 AZN");
  assert.strictEqual(tryEvaluateInline("10 km in m"), "= 10,000 m");
});

test("Item 6 (Typing Streak): Milestone tracking and cheers", () => {
  const tracker = new TypingStreakTracker();
  tracker.reset();

  assert.strictEqual(tracker.getStreak(), 0);

  // Record normal typing strokes
  for (let i = 0; i < 55; i++) {
    tracker.recordKey("a");
  }

  assert.strictEqual(tracker.getStreak(), 55);

  // Check milestones structure
  assert.strictEqual(TypingStreakTracker.MILESTONES.length, 3);
  assert.strictEqual(TypingStreakTracker.MILESTONES[0].streak, 50);
  assert.strictEqual(TypingStreakTracker.MILESTONES[0].xpBonus, 5);
  assert.strictEqual(TypingStreakTracker.MILESTONES[1].streak, 100);
  assert.strictEqual(TypingStreakTracker.MILESTONES[1].xpBonus, 10);
  assert.strictEqual(TypingStreakTracker.MILESTONES[2].streak, 250);
  assert.strictEqual(TypingStreakTracker.MILESTONES[2].xpBonus, 25);

  tracker.reset();
  assert.strictEqual(tracker.getStreak(), 0);
});
