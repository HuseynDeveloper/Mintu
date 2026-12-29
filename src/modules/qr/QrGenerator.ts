/**
 * Mintu QR Code Generator (Milestone 8 - Item 1 Patch)
 * Uses standard QRCode engine to produce 100% valid, crisp, scannable QR codes.
 * Zero-rounding square modules guaranteed to scan on every smartphone camera.
 */

import QRCode from "qrcode";
import { appBridge } from "../../core/AppBridge.ts";
import { eventBus } from "../../core/EventBus.ts";

export interface QrOptions {
  size?: number;
  margin?: number;
  darkColor?: string;
  lightColor?: string;
  eccLevel?: "L" | "M" | "Q" | "H";
}

export class QrGenerator {
  /**
   * Generates a 100% standard, crisp SVG string with pure square modules.
   */
  public static async toSvgAsync(text: string, options: QrOptions = {}): Promise<string> {
    const margin = options.margin ?? 3;
    const dark = options.darkColor ?? "#000000";
    const light = options.lightColor ?? "#ffffff";
    const errorCorrectionLevel = options.eccLevel ?? "M";

    return new Promise((resolve, reject) => {
      QRCode.toString(
        text,
        {
          type: "svg",
          margin,
          errorCorrectionLevel,
          color: {
            dark,
            light,
          },
        },
        (err, svgString) => {
          if (err) {
            reject(err);
          } else {
            resolve(svgString);
          }
        }
      );
    });
  }

  /**
   * Synchronous SVG generator with rock-solid square modules and standard finder patterns.
   */
  public static toSvg(text: string, options: QrOptions = {}): string {
    // Generate QR matrix using QRCode.create
    const qrData = QRCode.create(text, {
      errorCorrectionLevel: options.eccLevel ?? "M",
    });

    const modules = qrData.modules;
    const size = modules.size;
    const margin = options.margin ?? 3;
    const total = size + margin * 2;
    const displaySize = options.size ?? 220;
    const dark = options.darkColor ?? "#000000";
    const light = options.lightColor ?? "#ffffff";

    let rects = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules.get(r, c)) {
          // Sharp, solid 1x1 rect with NO rounded corners (rx=0) for 100% phone scanner compatibility
          rects += `<rect x="${c + margin}" y="${r + margin}" width="1" height="1" fill="${dark}" />`;
        }
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${displaySize}" height="${displaySize}" shape-rendering="crispEdges">
      <rect width="100%" height="100%" fill="${light}" rx="0" />
      ${rects}
    </svg>`;
  }

  /**
   * Standard 2D boolean matrix for testing.
   */
  public static encode(text: string, eccLevel: "L" | "M" = "M"): boolean[][] {
    const qrData = QRCode.create(text, { errorCorrectionLevel: eccLevel });
    const size = qrData.modules.size;
    const matrix: boolean[][] = [];
    for (let r = 0; r < size; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < size; c++) {
        row.push(Boolean(qrData.modules.get(r, c)));
      }
      matrix.push(row);
    }
    return matrix;
  }

  public static wifiString(ssid: string, password: string = "", type: "WPA" | "WEP" | "nopass" = "WPA"): string {
    return `WIFI:T:${type};S:${ssid};P:${password};;`;
  }

  public static fileShareString(fileName: string, fileSize: number, customLink?: string): string {
    if (customLink) return customLink;
    const sizeKb = (fileSize / 1024).toFixed(1);
    return `Mintu Drop: ${fileName} (${sizeKb} KB)\nTelefona kocuruldu`;
  }
}

/**
 * Robust clipboard copy that works in all WebView2 and browser contexts.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  // 1. Native Rust Win32 CF_UNICODETEXT write (works even when WebView2 isn't focused)
  if (appBridge.isTauri) {
    try {
      const ok = await appBridge.writeClipboardText(text);
      if (ok) return true;
    } catch {}
  }

  // 2. Modern browser clipboard API
  if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below
    }
  }

  // 3. Reliable textarea fallback
  try {
    if (typeof document === "undefined") return false;
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const successful = document.execCommand("copy");
    ta.remove();
    return successful;
  } catch {
    return false;
  }
}

/**
 * Shows an interactive QR modal dialog with crisp, phone-scannable QR and guaranteed clipboard copy.
 */
export function showQrShareModal(title: string, textOrUrl: string, subtitle?: string): void {
  if (typeof document === "undefined") return;

  const existing = document.getElementById("mintu-qr-modal-overlay");
  if (existing) existing.remove();

  // Solid, sharp black on pure white with crispEdges for smartphone camera instant detection
  const svg = QrGenerator.toSvg(textOrUrl, {
    size: 210,
    margin: 3,
    darkColor: "#000000",
    lightColor: "#ffffff",
  });

  const overlay = document.createElement("div");
  overlay.id = "mintu-qr-modal-overlay";
  overlay.style.cssText = `
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(0, 0, 0, 0.72);
    backdrop-filter: blur(10px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 999999;
    animation: mintuFadeIn 0.15s ease-out;
  `;

  const card = document.createElement("div");
  card.style.cssText = `
    background: #18181b;
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 25px 50px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(32, 201, 151, 0.35);
    border-radius: 18px;
    padding: 22px;
    max-width: 310px;
    width: 90%;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    color: #f4f4f5;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  `;

  card.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; margin-bottom: 12px;">
      <div style="font-weight: 700; font-size: 13px; color: #20c997; letter-spacing: 0.6px;">MINTU QR SHARE</div>
      <button id="mintu-qr-close-btn" style="background: none; border: none; color: #a1a1aa; font-size: 18px; cursor: pointer; padding: 2px 6px;">✕</button>
    </div>
    <div style="font-size: 13px; font-weight: 600; margin-bottom: 4px; word-break: break-all; color: #ffffff;">${title}</div>
    ${subtitle ? `<div style="font-size: 11px; color: #9ca3af; margin-bottom: 12px;">${subtitle}</div>` : ""}
    <div style="background: #ffffff; padding: 10px; border-radius: 10px; display: inline-block; margin-bottom: 14px; box-shadow: 0 6px 16px rgba(0,0,0,0.4);">
      ${svg}
    </div>
    <div style="font-size: 11px; color: #a1a1aa; margin-bottom: 14px; line-height: 1.4;">
      Telefon kamerası ilə dərhal skan edin
    </div>
    <div style="display: flex; gap: 8px; width: 100%;">
      <button id="mintu-qr-copy-btn" style="flex: 1; padding: 8px 12px; background: #20c997; border: none; border-radius: 8px; color: #022c22; font-size: 12px; font-weight: 700; cursor: pointer; transition: background 0.15s ease;">
        Mətni Kopyala
      </button>
      <button id="mintu-qr-ok-btn" style="flex: 1; padding: 8px 12px; background: #27272a; border: 1px solid rgba(255,255,255,0.12); border-radius: 8px; color: #e4e4e7; font-size: 12px; font-weight: 500; cursor: pointer;">
        Bağla
      </button>
    </div>
  `;

  overlay.appendChild(card);
  document.body.appendChild(overlay);
  // Register modal card in HitTester so transparent overlay click-through allows clicking buttons!
  eventBus.emit("hit:register-element", card);
  appBridge.focusMainWindow();

  const close = () => {
    eventBus.emit("hit:unregister-element", card);
    overlay.remove();
  };
  card.querySelector("#mintu-qr-close-btn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    close();
  });
  card.querySelector("#mintu-qr-ok-btn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    close();
  });

  const copyBtn = card.querySelector("#mintu-qr-copy-btn") as HTMLButtonElement | null;
  copyBtn?.addEventListener("click", async (e) => {
    e.stopPropagation();
    const success = await copyToClipboard(textOrUrl);
    if (copyBtn) {
      copyBtn.textContent = success ? "Kopyalandı!" : "Xəta!";
      copyBtn.style.background = success ? "#34d399" : "#ef4444";
      setTimeout(() => {
        if (copyBtn) {
          copyBtn.textContent = "Mətni Kopyala";
          copyBtn.style.background = "#20c997";
        }
      }, 1500);
    }
  });

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });
}
