/**
 * Mintu Typing Streak & Cheers Tracker (Milestone 8 - Item 6)
 * Detects sustained typing flow, puts Mintu into focused typing state with laptop,
 * and celebrates typing streak milestones (50, 100, 250 keys) with XP rewards.
 */

import { eventBus } from "../core/EventBus.ts";
import { xpManager } from "../gamification/XPManager.ts";
import { i18n } from "../core/i18n.ts";

export interface TypingMilestone {
  streak: number;
  xpBonus: number;
  message: string;
}

export class TypingStreakTracker {
  private currentStreak = 0;
  private lastKeyTime = 0;
  private idleResetTimeout: any = null;
  private isTypingStateActive = false;
  private achievedMilestones = new Set<number>();

  public static readonly MILESTONES: TypingMilestone[] = [
    { streak: 50, xpBonus: 5, message: "50 simvol! Super fokus!" },
    { streak: 100, xpBonus: 10, message: "100 simvol! Möhtəşəm kod axını!" },
    { streak: 250, xpBonus: 25, message: "250 simvol! Zirvə məhsuldarlıq!" },
  ];

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", (e) => this.recordKey(e.key), { passive: true });
    }
  }

  public recordKey(keyName: string = ""): void {
    // Ignore meta keys that aren't typing
    if (["Shift", "Control", "Alt", "Meta", "Escape", "CapsLock"].includes(keyName)) {
      return;
    }

    const now = Date.now();
    const gap = now - this.lastKeyTime;
    this.lastKeyTime = now;

    // If typed within 3.5 seconds, increment streak
    if (gap < 3500) {
      this.currentStreak++;
    } else {
      this.currentStreak = 1;
      this.achievedMilestones.clear();
    }

    // Activate typing pose after 3 consecutive keys
    if (this.currentStreak >= 3 && !this.isTypingStateActive) {
      this.isTypingStateActive = true;
      eventBus.emit("pet:action", { type: "state", payload: "typing" });
    }

    // Check milestones
    for (const m of TypingStreakTracker.MILESTONES) {
      if (this.currentStreak >= m.streak && !this.achievedMilestones.has(m.streak)) {
        this.achievedMilestones.add(m.streak);
        const h = i18n.t().petHub;
        const localizedMsg =
          m.streak === 50
            ? h.typingMilestone50
            : m.streak === 100
              ? h.typingMilestone100
              : m.streak === 250
                ? h.typingMilestone250
                : m.message;
        xpManager.addXP(m.xpBonus, localizedMsg);
        eventBus.emit("pet:say", {
          text: localizedMsg,
          durationMs: 3200,
        });
        eventBus.emit("typing:milestone", {
          streak: m.streak,
          xpBonus: m.xpBonus,
          message: localizedMsg,
        });
      }
    }

    // Reset timer: after 5.0 seconds of inactivity, return to idle smoothly
    if (this.idleResetTimeout) clearTimeout(this.idleResetTimeout);
    this.idleResetTimeout = setTimeout(() => {
      this.handleTypingIdle();
    }, 5000);
  }

  private handleTypingIdle(): void {
    if (this.isTypingStateActive) {
      this.isTypingStateActive = false;
      eventBus.emit("pet:action", { type: "state", payload: "idle" });
    }
  }

  public getStreak(): number {
    return this.currentStreak;
  }

  public reset(): void {
    this.currentStreak = 0;
    this.achievedMilestones.clear();
    if (this.idleResetTimeout) clearTimeout(this.idleResetTimeout);
    this.handleTypingIdle();
  }
}

export const typingStreakTracker = new TypingStreakTracker();
