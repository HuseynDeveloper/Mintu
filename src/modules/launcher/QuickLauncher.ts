/**
 * Mintu Quick Launcher / Spotlight Command Palette (Milestone 8 - Item 3)
 * Activated with Alt + Space.
 * Features instant math evaluation, currency conversion, built-in commands, and search shortcuts.
 */

import { tryEvaluateInline } from "../../core/InlineEvaluator.ts";
import { eventBus } from "../../core/EventBus.ts";
import { showQrShareModal } from "../qr/QrGenerator.ts";
import { flappyMintu } from "../minigame/FlappyMintu.ts";
import { timerEngine } from "../timer/TimerEngine.ts";

export interface LauncherItem {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  action: () => void | Promise<void>;
}

export class QuickLauncher {
  private overlay: HTMLElement | null = null;
  private inputEl: HTMLInputElement | null = null;
  private resultsEl: HTMLElement | null = null;
  private selectedIndex = 0;
  private currentItems: LauncherItem[] = [];

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", (e) => {
        // Alt + Space to toggle launcher
        if (e.altKey && (e.code === "Space" || e.key === " ")) {
          e.preventDefault();
          this.toggle();
        }
      });

      // Listen to Tauri hotkey trigger if emitted
      eventBus.on("launcher:toggle", () => this.toggle());
    }
  }

  public toggle(): void {
    if (this.overlay) {
      this.close();
    } else {
      this.open();
    }
  }

  public open(): void {
    if (typeof document === "undefined") return;
    if (this.overlay) this.close();

    this.overlay = document.createElement("div");
    this.overlay.id = "mintu-quick-launcher";
    this.overlay.style.cssText = `
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(12px);
      display: flex;
      flex-direction: column;
      align-items: center;
      padding-top: 14vh;
      z-index: 999998;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      animation: mintuFadeIn 0.15s ease-out;
    `;

    const card = document.createElement("div");
    card.style.cssText = `
      background: #18181b;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 16px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(32, 201, 151, 0.3);
      width: 540px;
      max-width: 90%;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    `;

    const inputWrap = document.createElement("div");
    inputWrap.style.cssText = `
      display: flex;
      align-items: center;
      padding: 14px 18px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      gap: 12px;
    `;

    inputWrap.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#20c997" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
    `;

    this.inputEl = document.createElement("input");
    this.inputEl.type = "text";
    this.inputEl.placeholder = "Komanda və ya axtarış (məs: 25*4, qr, flappy, timer, note)...";
    this.inputEl.style.cssText = `
      flex: 1;
      background: transparent;
      border: none;
      outline: none;
      color: #f4f4f5;
      font-size: 16px;
      font-family: inherit;
    `;

    inputWrap.appendChild(this.inputEl);

    this.resultsEl = document.createElement("div");
    this.resultsEl.style.cssText = `
      max-height: 320px;
      overflow-y: auto;
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    `;

    const footer = document.createElement("div");
    footer.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 16px;
      background: #121214;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 11px;
      color: #71717a;
    `;
    footer.innerHTML = `
      <div>Mintu Spotlight • Alt + Space</div>
      <div>Seçmək: <span style="color: #20c997;">↵ Enter</span> • Bağla: <span style="color: #20c997;">Esc</span></div>
    `;

    card.appendChild(inputWrap);
    card.appendChild(this.resultsEl);
    card.appendChild(footer);
    this.overlay.appendChild(card);
    document.body.appendChild(this.overlay);

    this.overlay.addEventListener("click", (e) => {
      if (e.target === this.overlay) this.close();
    });

    this.inputEl.addEventListener("input", () => this.handleQuery(this.inputEl?.value || ""));
    this.inputEl.addEventListener("keydown", (e) => this.handleKeyNav(e));

    this.handleQuery("");
    setTimeout(() => this.inputEl?.focus(), 50);
  }

  private handleQuery(q: string): void {
    const query = q.trim();
    const items: LauncherItem[] = [];

    // 1. Math / Unit inline evaluation
    if (query) {
      const inlineEval = tryEvaluateInline(query);
      if (inlineEval) {
        const cleanAnswer = inlineEval.replace(/^=\s*/, "");
        items.push({
          id: "math-eval",
          title: inlineEval,
          subtitle: "Hesablama nəticəsini mübadilə buferinə kopyalamaq üçün Enter basın",
          badge: "Riyaziyyat",
          action: async () => {
            await navigator.clipboard?.writeText(cleanAnswer);
            this.close();
          },
        });
      }
    }

    // 2. Specific prefix commands
    if (query.startsWith("qr ")) {
      const payload = query.slice(3).trim();
      items.push({
        id: "qr-action",
        title: `QR Kod Yarat: "${payload}"`,
        subtitle: "Mətni telefona skan etmək üçün QR pəncərəsini aç",
        badge: "QR",
        action: () => {
          showQrShareModal("Quick QR", payload, "Telefon kamerası ilə skan edin");
          this.close();
        },
      });
    }

    // 3. Default App Commands
    const standardCommands: LauncherItem[] = [
      {
        id: "cmd-flappy",
        title: "Flappy Mintu",
        subtitle: "2 dəqiqəlik relaks üçün mini-oyun başlat",
        badge: "Oyun",
        action: () => {
          this.close();
          flappyMintu.open();
        },
      },
      {
        id: "cmd-qr",
        title: "QR Share Aç",
        subtitle: "İstənilən mətn və ya link üçün QR kod paylaşımı",
        badge: "QR",
        action: () => {
          this.close();
          showQrShareModal("Mintu QR Share", "https://github.com/HuseynDeveloper/Mintu", "Mintu Desktop Pet");
        },
      },
      {
        id: "cmd-timer",
        title: "Pomodoro Taymeri (25 dəq)",
        subtitle: "Fokus rejimini başlat və Mintu qulaqlıq taxır",
        badge: "Fokus",
        action: () => {
          this.close();
          eventBus.emit("island:request-state", "timer");
          timerEngine.startPomodoro({}, "Pomodoro Focus");
        },
      },
      {
        id: "cmd-pethub",
        title: "Mintu Pet Hub",
        subtitle: "Mintu statusu, qulluq, qarderob və widget idarəsi",
        badge: "Pet",
        action: () => {
          this.close();
          eventBus.emit("island:request-state", "expanded");
        },
      },
      {
        id: "cmd-shelf",
        title: "Notch File Shelf",
        subtitle: "Fayl rəfini və sürətli ötürməni göstər",
        badge: "Fayllar",
        action: () => {
          this.close();
          eventBus.emit("island:request-state", "shelf");
        },
      },
      {
        id: "cmd-clipboard",
        title: "Clipboard Tarixçəsi",
        subtitle: "Son 15 kopyalanmış mətni nəzərdən keçir (Ctrl+Shift+V)",
        badge: "Bufer",
        action: () => {
          this.close();
          eventBus.emit("island:request-state", "clipboard");
        },
      },
      {
        id: "cmd-color",
        title: "Ekrandan Rəng Seçici (HEX Eyedropper)",
        subtitle: "Piksellərin rəngini təyin et və kopyala (Ctrl+Alt+C)",
        badge: "Rəng",
        action: () => {
          this.close();
          eventBus.emit("tool:color-picker", {});
        },
      },
      {
        id: "cmd-settings",
        title: "Mintu Tənzimləmələri",
        subtitle: "Dil seçimi, dərilər, avtostart və qısayol parametrləri",
        badge: "Tənzimləmə",
        action: () => {
          this.close();
          eventBus.emit("island:request-state", "settings");
        },
      },
    ];

    // Filter standard commands
    if (!query) {
      items.push(...standardCommands);
    } else {
      const lower = query.toLowerCase();
      const matched = standardCommands.filter(
        (c) => c.title.toLowerCase().includes(lower) || c.subtitle.toLowerCase().includes(lower) || c.badge?.toLowerCase().includes(lower)
      );
      items.push(...matched);

      // Web Search fallback
      items.push({
        id: "web-google",
        title: `Google-da Axtar: "${query}"`,
        subtitle: "Brauzerdə Google axtarışını aç",
        badge: "Google",
        action: () => {
          if (typeof window !== "undefined") window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank");
          this.close();
        },
      });
      items.push({
        id: "web-github",
        title: `GitHub-da Axtar: "${query}"`,
        subtitle: "GitHub repozitoriyaları üzrə axtarış",
        badge: "GitHub",
        action: () => {
          if (typeof window !== "undefined") window.open(`https://github.com/search?q=${encodeURIComponent(query)}`, "_blank");
          this.close();
        },
      });
    }

    this.currentItems = items;
    this.selectedIndex = 0;
    this.renderResults();
  }

  private renderResults(): void {
    if (!this.resultsEl) return;
    this.resultsEl.innerHTML = "";

    if (this.currentItems.length === 0) {
      this.resultsEl.innerHTML = `
        <div style="padding: 16px; text-align: center; color: #71717a; font-size: 13px;">
          Uyğun komanda tapılmadı
        </div>
      `;
      return;
    }

    this.currentItems.forEach((item, idx) => {
      const isSelected = idx === this.selectedIndex;
      const el = document.createElement("div");
      el.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        border-radius: 10px;
        cursor: pointer;
        background: ${isSelected ? "rgba(32, 201, 151, 0.14)" : "transparent"};
        border: 1px solid ${isSelected ? "rgba(32, 201, 151, 0.3)" : "transparent"};
        transition: background 0.1s ease;
      `;

      el.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 2px;">
          <div style="color: ${isSelected ? "#20c997" : "#f4f4f5"}; font-size: 14px; font-weight: 500;">
            ${item.title}
          </div>
          <div style="color: #a1a1aa; font-size: 11px;">
            ${item.subtitle}
          </div>
        </div>
        ${item.badge ? `
          <span style="
            font-size: 10px;
            font-weight: 600;
            padding: 3px 7px;
            border-radius: 6px;
            background: ${isSelected ? "#20c997" : "#27272a"};
            color: ${isSelected ? "#022c22" : "#a1a1aa"};
          ">${item.badge}</span>
        ` : ""}
      `;

      el.addEventListener("mouseenter", () => {
        this.selectedIndex = idx;
        this.renderResults();
      });

      el.addEventListener("click", () => {
        item.action();
      });

      this.resultsEl?.appendChild(el);
    });
  }

  private handleKeyNav(e: KeyboardEvent): void {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      this.selectedIndex = (this.selectedIndex + 1) % this.currentItems.length;
      this.renderResults();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      this.selectedIndex = (this.selectedIndex - 1 + this.currentItems.length) % this.currentItems.length;
      this.renderResults();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (this.currentItems[this.selectedIndex]) {
        this.currentItems[this.selectedIndex].action();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      this.close();
    }
  }

  public close(): void {
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
      this.inputEl = null;
      this.resultsEl = null;
    }
  }
}

export const quickLauncher = new QuickLauncher();
