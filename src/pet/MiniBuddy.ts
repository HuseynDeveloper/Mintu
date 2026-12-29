export type MiniBuddyType = "none" | "fish" | "cat" | "star";

const STORAGE_KEY = "mintu_mini_buddy_type";

/**
 * Lightweight optional 2nd Mini Buddy companion that gently floats beside Mintu
 * in Free Desktop Mode and inside the Dynamic Island.
 */
export class MiniBuddy {
  public readonly el: HTMLElement;
  private type: MiniBuddyType = "none";
  private x = 200;
  private y = 200;
  private phase = 0;

  constructor(private isIslandBadge: boolean = false) {
    this.el = document.createElement("div");
    this.el.className = isIslandBadge ? "mintu-buddy-badge" : "mintu-mini-buddy";
    this.loadFromStorage();
    this.renderSvg();
  }

  public loadFromStorage(): MiniBuddyType {
    try {
      const saved = (localStorage.getItem(STORAGE_KEY) || "none") as MiniBuddyType;
      if (["none", "fish", "cat", "star"].includes(saved)) {
        this.type = saved;
      }
    } catch {}
    return this.type;
  }

  public setType(next: MiniBuddyType): void {
    this.type = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    this.renderSvg();
  }

  public getType(): MiniBuddyType {
    return this.type;
  }

  private renderSvg(): void {
    if (this.type === "none") {
      this.el.style.display = "none";
      this.el.innerHTML = "";
      return;
    }

    const sz = this.isIslandBadge ? 22 : 42;
    let svg = "";
    if (this.type === "fish") {
      svg = `<svg width="${sz}" height="${sz}" viewBox="0 0 48 48">
        <path d="M12 24 C12 14 26 11 33 18 L43 13 L40 24 L43 35 L33 30 C26 37 12 34 12 24 Z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="19" cy="22" r="2.6" fill="#0f172a"/><circle cx="18.3" cy="21.3" r="1" fill="#ffffff"/>
        <circle cx="8" cy="14" r="2" fill="#bae6fd" opacity="0.75"/><circle cx="5" cy="9" r="1.4" fill="#bae6fd" opacity="0.55"/>
      </svg>`;
    } else if (this.type === "cat") {
      svg = `<svg width="${sz}" height="${sz}" viewBox="0 0 48 48">
        <path d="M12 20 L14 8 L22 15 L26 15 L34 8 L36 20 C39 24 38 36 24 36 C10 36 9 24 12 20 Z" fill="#a7f3d0" stroke="#065f46" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="19" cy="24" r="2.3" fill="#0f172a"/><circle cx="29" cy="24" r="2.3" fill="#0f172a"/>
        <path d="M22 28 Q24 30.5 26 28" fill="none" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    } else {
      svg = `<svg width="${sz}" height="${sz}" viewBox="0 0 48 48">
        <polygon points="24,6 29,17 41,19 32,27 34,39 24,33 14,39 16,27 7,19 19,17" fill="#fde047" stroke="#ca8a04" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="20" cy="22" r="2" fill="#451a03"/><circle cx="28" cy="22" r="2" fill="#451a03"/>
        <path d="M21.5 26.5 Q24 28.5 26.5 26.5" fill="none" stroke="#451a03" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
    }

    this.el.innerHTML = svg;
    this.el.style.display = this.isIslandBadge ? "inline-flex" : "block";
  }

  public update(dtSec: number, _nowSec: number, targetX: number, targetY: number, visible: boolean): void {
    if (this.isIslandBadge) return;
    if (!visible || this.type === "none") {
      this.el.style.display = "none";
      return;
    }
    this.el.style.display = "block";
    this.phase += dtSec * 3.2;
    const goalX = targetX - 36;
    const goalY = targetY + 12 + Math.sin(this.phase) * 7;
    const ease = 1 - Math.exp(-6.5 * dtSec);
    this.x += (goalX - this.x) * ease;
    this.y += (goalY - this.y) * ease;
    const tilt = Math.sin(this.phase * 0.7) * 6;
    this.el.style.transform = `translate3d(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
  }
}
