/**
 * Subtle Top-Edge Glow Pulse (#15):
 * Zero-overhead CSS composited corner aura pulse for silent visual feedback on
 * Pomodoro finish, completed Downloads, Charger events, or Mic-On alerts.
 */

export type TopGlowTone = "mint" | "amber" | "sky" | "alert";

export class TopEdgeGlow {
  public readonly el: HTMLElement;
  private hideTimer: number | null = null;
  private enabled: boolean = true;

  constructor() {
    this.el = document.createElement("div");
    this.el.className = "mintu-top-edge-glow";
    this.el.innerHTML = `<div class="glow-corner left"></div><div class="glow-corner right"></div>`;
    this.enabled = typeof localStorage === "undefined" || localStorage.getItem("mintu_edge_glow") !== "off";
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    try {
      localStorage.setItem("mintu_edge_glow", on ? "on" : "off");
    } catch {}
    if (!on) {
      this.el.classList.remove("active");
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public pulse(tone: TopGlowTone = "mint", durationMs: number = 2200): void {
    if (!this.enabled) return;
    this.el.dataset.tone = tone;
    this.el.classList.remove("active");
    void this.el.offsetWidth;
    this.el.classList.add("active");
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => {
      this.el.classList.remove("active");
    }, durationMs);
  }
}
