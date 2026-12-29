import test from "node:test";
import assert from "node:assert/strict";
import { XPManager, SHOP_CATALOG } from "../src/gamification/XPManager.ts";
import { translateText } from "../src/modules/translate/TranslateService.ts";
import { AnimationController } from "../src/pet/AnimationController.ts";
import { BehaviorScheduler } from "../src/pet/behavior/BehaviorScheduler.ts";
import { MoodManager } from "../src/pet/MoodManager.ts";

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

test("v0.2.5: XPManager Coins, Daily Quests & Coin Shop purchases", () => {
  localStorage.clear();
  const xm = new XPManager();

  const initialCoins = xm.getCoins();
  assert.ok(initialCoins >= 30);

  // Earning XP grants coins automatically
  xm.addXP(40, "Quest progress test");
  assert.ok(xm.getCoins() >= initialCoins + 20);

  // Purchasing popcorn accessory succeeds with sufficient coins
  const res = xm.buyShopItem("popcorn");
  assert.strictEqual(res.ok, true);
  assert.strictEqual(xm.isShopItemUnlocked("popcorn"), true);
  assert.strictEqual(xm.equipAccessory("popcorn"), true);

  // Daily quest completion awards bonus coins
  const beforeQuestCoins = xm.getCoins();
  xm.advanceQuest("quest_focus", 1);
  assert.strictEqual(xm.getCoins(), beforeQuestCoins + 35);
  assert.ok(SHOP_CATALOG.length >= 6);
});

test("v0.2.5: Typing animation stays locked even when music ticks fire", () => {
  const anim = new AnimationController();
  const scheduler = new BehaviorScheduler(anim, false);
  const mood = new MoodManager();
  mood.setMoodEnabled(true);

  scheduler.setMusicPlaying(true);
  assert.strictEqual(anim.getStateName(), "dance");

  // User starts typing: must enter typing and NOT bounce back to dance on next update() ticks!
  scheduler.onTypingPulse();
  assert.strictEqual(anim.getStateName(), "typing");

  scheduler.update();
  scheduler.setMusicPlaying(true);
  scheduler.update();
  assert.strictEqual(anim.getStateName(), "typing");
});

test("v0.2.5: DanceState reacts dynamically to audioBeatLevel", () => {
  const anim = new AnimationController();
  anim.setState("dance", 0.01);
  anim.audioBeatLevel = 0.0;
  const calmPose = anim.update(1.2, 0.016);

  anim.audioBeatLevel = 1.0;
  const hypedPose = anim.update(1.2, 0.016);

  assert.ok(Math.abs(hypedPose.bodyRotation) >= Math.abs(calmPose.bodyRotation));
});

test("v0.2.5: TranslateService handles inline math expressions offline", async () => {
  const res = await translateText("25 * 4 + 10", "az");
  assert.strictEqual(res.translatedText, "= 110");
  assert.strictEqual(res.isOfflineEval, true);
});
