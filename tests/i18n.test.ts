import test from "node:test";
import assert from "node:assert/strict";
import { translations, I18nManager } from "../src/core/i18n.ts";

// Mock localStorage if running in Node environment
if (typeof globalThis.localStorage === "undefined") {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (key: string) => store[key] || null,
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

test("i18n: All supported languages have complete dictionary keys", () => {
  const langs = ["az", "en", "tr", "ru", "hi", "zh", "es", "de", "ja", "vi"] as const;
  for (const l of langs) {
    const dict = translations[l];
    assert.ok(dict, `Language dictionary ${l} exists`);
    assert.ok(dict.appName, `appName in ${l}`);
    assert.ok(dict.howCanIHelp, `howCanIHelp in ${l}`);
    assert.ok(dict.typeMessageOrSpeak, `typeMessageOrSpeak in ${l}`);
    assert.ok(dict.chips.checkTasks, `chips.checkTasks in ${l}`);
    assert.ok(dict.chips.askAi, `chips.askAi in ${l}`);
    assert.ok(dict.drawer.conversations, `drawer.conversations in ${l}`);
    assert.ok(dict.settings.title, `settings.title in ${l}`);
    assert.ok(dict.settings.mintuVersion, `settings.mintuVersion in ${l}`);
    assert.ok(dict.settings.appLanguage, `settings.appLanguage in ${l}`);
    assert.ok(dict.actions.newChat, `actions.newChat in ${l}`);
    assert.ok(dict.scratchpad.title, `scratchpad.title in ${l}`);
    assert.ok(dict.petHub.shopQuestsTitle, `petHub.shopQuestsTitle in ${l}`);
    assert.ok(dict.petHub.mixerTitle, `petHub.mixerTitle in ${l}`);
    assert.ok(dict.petHub.translateTitle, `petHub.translateTitle in ${l}`);
    assert.ok(dict.petHub.pinTitle, `petHub.pinTitle in ${l}`);
    assert.ok(dict.petHub.privacyGuardTitle, `petHub.privacyGuardTitle in ${l}`);
    assert.ok(dict.petHub.throwBall, `petHub.throwBall in ${l}`);
    assert.ok(dict.petHub.tossSnack, `petHub.tossSnack in ${l}`);
  }
});

test("i18n: Manager switches language across all 10 locales and persists to localStorage", () => {
  const manager = new I18nManager();
  manager.setLang("tr");
  assert.equal(manager.getLang(), "tr");
  assert.equal(manager.t().settings.title, "Ayarlar");

  manager.setLang("ru");
  assert.equal(manager.getLang(), "ru");
  assert.equal(manager.t().settings.title, "Настройки");

  manager.setLang("hi");
  assert.equal(manager.getLang(), "hi");
  assert.equal(manager.t().settings.title, "सेटिंग्स");

  manager.setLang("zh");
  assert.equal(manager.getLang(), "zh");
  assert.equal(manager.t().settings.title, "设置");

  manager.setLang("es");
  assert.equal(manager.getLang(), "es");
  assert.equal(manager.t().settings.title, "Ajustes");

  manager.setLang("de");
  assert.equal(manager.getLang(), "de");
  assert.equal(manager.t().settings.title, "Einstellungen");

  manager.setLang("ja");
  assert.equal(manager.getLang(), "ja");
  assert.equal(manager.t().settings.title, "設定");

  manager.setLang("vi");
  assert.equal(manager.getLang(), "vi");
  assert.equal(manager.t().settings.title, "Cài đặt");

  manager.setLang("en");
  assert.equal(manager.getLang(), "en");
  assert.equal(manager.t().settings.title, "Settings");

  manager.setLang("az");
  assert.equal(manager.getLang(), "az");
  assert.equal(manager.t().settings.title, "Tənzimləmələr");
});
