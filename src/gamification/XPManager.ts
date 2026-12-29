/**
 * Mintu Gamification & XP Engine (Milestone 8)
 * Manages experience points (XP), pet leveling, focus streak tracking,
 * and unlocks accessories for Pomodoro study and productive work.
 */

import { eventBus } from "../core/EventBus.ts";
import { i18n } from "../core/i18n.ts";

export interface DailyQuestProgress {
  id: string;
  titleKey: string;
  target: number;
  progress: number;
  rewardCoins: number;
  completed: boolean;
}

export interface ShopItem {
  id: string;
  kind: "accessory" | "theme" | "toy";
  name: string;
  cost: number;
}

export interface PetStats {
  totalXP: number;
  level: number;
  coins: number;
  pomodorosCompleted: number;
  focusMinutes: number;
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  unlockedAccessories: string[];
  equippedAccessory: string;
  unlockedShopItems: string[];
  activeTheme: string;
  dailyQuests: DailyQuestProgress[];
}

export const SHOP_CATALOG: ShopItem[] = [
  { id: "popcorn", kind: "accessory", name: "Popkorn", cost: 25 },
  { id: "party_hat", kind: "accessory", name: "Şənlik Papağı", cost: 35 },
  { id: "brush", kind: "accessory", name: "Rəssam Fırçası", cost: 30 },
  { id: "toy_golden_ball", kind: "toy", name: "Qızıl Top", cost: 40 },
  { id: "theme_neon_gold", kind: "theme", name: "Qızılı Ada Çərçivəsi", cost: 55 },
  { id: "theme_cyber_cyan", kind: "theme", name: "Kiber Mavi Tema", cost: 55 },
];

export interface LevelProgress {
  level: number;
  totalXP: number;
  xpInLevel: number;
  xpNeededForLevel: number;
  progressPercent: number;
}

export class XPManager {
  private stats: PetStats;

  constructor() {
    this.stats = this.loadStats();
    this.checkDailyStreak();
    this.initListeners();
  }

  private createDefaultQuests(): DailyQuestProgress[] {
    return [
      { id: "quest_typing", titleKey: "typing", target: 50, progress: 0, rewardCoins: 20, completed: false },
      { id: "quest_focus", titleKey: "focus", target: 1, progress: 0, rewardCoins: 35, completed: false },
      { id: "quest_play", titleKey: "play", target: 2, progress: 0, rewardCoins: 25, completed: false },
    ];
  }

  private loadStats(): PetStats {
    try {
      const raw = localStorage.getItem("mintu_pet_stats");
      if (raw) {
        const parsed = JSON.parse(raw);
        const lvl = parsed.level || this.calcLevel(parsed.totalXP || 0);
        const unlocked: string[] = Array.isArray(parsed.unlockedAccessories)
          ? [...parsed.unlockedAccessories]
          : ["none", "glasses"];
        if (lvl >= 2 && !unlocked.includes("coffee_cup")) unlocked.push("coffee_cup");
        if (lvl >= 3 && !unlocked.includes("winter_hat")) unlocked.push("winter_hat");
        if (lvl >= 4 && !unlocked.includes("headphones")) unlocked.push("headphones");
        if (lvl >= 5 && !unlocked.includes("detective_hat")) unlocked.push("detective_hat");
        if (lvl >= 6 && !unlocked.includes("wizard_hat")) unlocked.push("wizard_hat");
        if (lvl >= 7 && !unlocked.includes("golden_crown")) unlocked.push("golden_crown");
        if (lvl >= 8 && !unlocked.includes("sunglasses")) unlocked.push("sunglasses");

        return {
          totalXP: parsed.totalXP || 0,
          level: lvl,
          coins: typeof parsed.coins === "number" ? parsed.coins : 30,
          pomodorosCompleted: parsed.pomodorosCompleted || 0,
          focusMinutes: parsed.focusMinutes || 0,
          streakDays: parsed.streakDays || 1,
          lastActiveDate: parsed.lastActiveDate || this.getTodayDateString(),
          unlockedAccessories: unlocked,
          equippedAccessory: parsed.equippedAccessory || "none",
          unlockedShopItems: Array.isArray(parsed.unlockedShopItems) ? parsed.unlockedShopItems : [],
          activeTheme: parsed.activeTheme || "default",
          dailyQuests: Array.isArray(parsed.dailyQuests) && parsed.dailyQuests.length === 3
            ? parsed.dailyQuests
            : this.createDefaultQuests(),
        };
      }
    } catch {}

    return {
      totalXP: 0,
      level: 1,
      coins: 30,
      pomodorosCompleted: 0,
      focusMinutes: 0,
      streakDays: 1,
      lastActiveDate: this.getTodayDateString(),
      unlockedAccessories: ["none", "glasses"],
      equippedAccessory: "none",
      unlockedShopItems: [],
      activeTheme: "default",
      dailyQuests: this.createDefaultQuests(),
    };
  }

  public saveStats(): void {
    try {
      localStorage.setItem("mintu_pet_stats", JSON.stringify(this.stats));
      eventBus.emit("gamification:stats-updated", this.getStats());
    } catch {}
  }

  private getTodayDateString(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  private checkDailyStreak(): void {
    const today = this.getTodayDateString();
    if (this.stats.lastActiveDate === today) return;

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;

    if (this.stats.lastActiveDate === yStr) {
      this.stats.streakDays += 1;
      this.addXP(25, "Daily focus streak bonus");
    } else {
      this.stats.streakDays = 1;
      this.addXP(10, "Daily active check-in");
    }

    this.stats.dailyQuests = this.createDefaultQuests();
    this.stats.lastActiveDate = today;
    this.saveStats();
  }

  public calcLevel(xp: number): number {
    // Level 1: 0..99
    // Level 2: 100..399
    // Level 3: 400..899
    // Level 4: 900..1599
    // Level N: (N-1)^2 * 100
    return Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
  }

  public xpForLevel(lvl: number): number {
    if (lvl <= 1) return 0;
    return Math.pow(lvl - 1, 2) * 100;
  }

  public getProgress(): LevelProgress {
    const currentLvl = this.calcLevel(this.stats.totalXP);
    const baseXP = this.xpForLevel(currentLvl);
    const nextXP = this.xpForLevel(currentLvl + 1);
    const needed = Math.max(1, nextXP - baseXP);
    const inLvl = Math.max(0, this.stats.totalXP - baseXP);
    const pct = Math.min(100, Math.floor((inLvl / needed) * 100));

    return {
      level: currentLvl,
      totalXP: this.stats.totalXP,
      xpInLevel: inLvl,
      xpNeededForLevel: needed,
      progressPercent: pct,
    };
  }

  public addXP(amount: number, reason: string): { gained: number; totalXP: number; level: number; leveledUp: boolean } {
    if (amount <= 0) {
      return { gained: 0, totalXP: this.stats.totalXP, level: this.stats.level, leveledUp: false };
    }

    const prevLevel = this.stats.level;
    this.stats.totalXP += amount;
    this.stats.coins += Math.max(1, Math.round(amount / 2));
    const newLevel = this.calcLevel(this.stats.totalXP);
    this.stats.level = newLevel;

    const leveledUp = newLevel > prevLevel;

    // Check unlocks
    if (newLevel >= 2 && !this.stats.unlockedAccessories.includes("coffee_cup")) {
      this.stats.unlockedAccessories.push("coffee_cup");
    }
    if (newLevel >= 3 && !this.stats.unlockedAccessories.includes("winter_hat")) {
      this.stats.unlockedAccessories.push("winter_hat");
    }
    if (newLevel >= 4 && !this.stats.unlockedAccessories.includes("headphones")) {
      this.stats.unlockedAccessories.push("headphones");
    }
    if (newLevel >= 5 && !this.stats.unlockedAccessories.includes("detective_hat")) {
      this.stats.unlockedAccessories.push("detective_hat");
    }
    if (newLevel >= 6 && !this.stats.unlockedAccessories.includes("wizard_hat")) {
      this.stats.unlockedAccessories.push("wizard_hat");
    }
    if (newLevel >= 7 && !this.stats.unlockedAccessories.includes("golden_crown")) {
      this.stats.unlockedAccessories.push("golden_crown");
    }
    if (newLevel >= 8 && !this.stats.unlockedAccessories.includes("sunglasses")) {
      this.stats.unlockedAccessories.push("sunglasses");
    }

    this.saveStats();

    eventBus.emit("gamification:xp-gained", {
      amount,
      reason,
      totalXP: this.stats.totalXP,
      level: newLevel,
      leveledUp,
    });

    if (leveledUp) {
      eventBus.emit("pet:action", { type: "state", payload: "happy" });
      const rawMsg = i18n.t()?.petHub?.levelUpMsg || "Level {level}!";
      eventBus.emit("pet:say", { text: rawMsg.replace("{level}", String(newLevel)) });
    }

    return { gained: amount, totalXP: this.stats.totalXP, level: newLevel, leveledUp };
  }

  public recordPomodoro(minutes: number): void {
    const mins = Math.max(1, Math.round(minutes));
    this.stats.pomodorosCompleted += 1;
    this.stats.focusMinutes += mins;

    // 10 XP per minute completed (e.g. 250 XP for a 25m Pomodoro)
    const gained = mins * 10;
    this.addXP(gained, `${mins} dəqiqəlik Pomodoro tamamlandı`);
  }

  public getStats(): PetStats {
    return { ...this.stats, unlockedAccessories: [...this.stats.unlockedAccessories] };
  }

  public equipAccessory(id: string): boolean {
    if (!this.stats.unlockedAccessories.includes(id) && id !== "none") {
      return false;
    }
    this.stats.equippedAccessory = id;
    this.saveStats();
    eventBus.emit("pet:accessory-changed", id);
    return true;
  }

  public getEquippedAccessory(): string {
    return this.stats.equippedAccessory || "none";
  }

  public getCoins(): number {
    return this.stats.coins ?? 0;
  }

  public addCoins(amount: number): number {
    if (amount <= 0) return this.stats.coins;
    this.stats.coins += amount;
    this.saveStats();
    eventBus.emit("shop:coins-updated", { coins: this.stats.coins });
    return this.stats.coins;
  }

  public advanceQuest(id: string, delta: number = 1): void {
    const q = this.stats.dailyQuests.find((x) => x.id === id);
    if (!q || q.completed) return;
    q.progress = Math.min(q.target, q.progress + delta);
    if (q.progress >= q.target) {
      q.completed = true;
      this.stats.coins += q.rewardCoins;
      eventBus.emit("shop:coins-updated", { coins: this.stats.coins });
      eventBus.emit("pet:say", { text: `+${q.rewardCoins} Coin!` });
    }
    this.saveStats();
  }

  public buyShopItem(itemId: string): { ok: boolean; reason?: string } {
    const item = SHOP_CATALOG.find((x) => x.id === itemId);
    if (!item) return { ok: false, reason: "Item not found" };
    if (this.stats.unlockedShopItems.includes(itemId) || this.stats.unlockedAccessories.includes(itemId)) {
      return { ok: true };
    }
    if (this.stats.coins < item.cost) {
      return { ok: false, reason: "Coin çatmır" };
    }
    this.stats.coins -= item.cost;
    this.stats.unlockedShopItems.push(itemId);
    if (item.kind === "accessory" && !this.stats.unlockedAccessories.includes(itemId)) {
      this.stats.unlockedAccessories.push(itemId);
    }
    if (item.kind === "theme") {
      this.stats.activeTheme = itemId;
    }
    this.saveStats();
    eventBus.emit("shop:coins-updated", { coins: this.stats.coins });
    return { ok: true };
  }

  public setTheme(themeId: string): void {
    if (themeId === "default" || this.stats.unlockedShopItems.includes(themeId)) {
      this.stats.activeTheme = themeId;
      this.saveStats();
    }
  }

  public isShopItemUnlocked(itemId: string): boolean {
    return this.stats.unlockedShopItems.includes(itemId) || this.stats.unlockedAccessories.includes(itemId);
  }

  private initListeners(): void {
    eventBus.on("timer:focus-completed", (data: any) => {
      const durationSec = data?.durationSec || 1500;
      const mins = Math.max(1, Math.round(durationSec / 60));
      this.recordPomodoro(mins);
      this.advanceQuest("quest_focus", 1);
    });

    eventBus.on("chat:message-sent", () => {
      this.addXP(5, "Aktiv söhbət");
    });

    eventBus.on("pet:star-caught", () => {
      this.advanceQuest("quest_play", 1);
    });

    eventBus.on("typing:milestone", (data: any) => {
      if (data?.streak) {
        this.advanceQuest("quest_typing", data.streak);
      }
    });
  }
}

export const xpManager = new XPManager();
