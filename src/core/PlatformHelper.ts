/**
 * Platform Detection Helper (macOS vs Windows)
 * Used for OS-specific asset and behavior tailoring (e.g. Apple MacBook vs Windows laptop in typing mode).
 */

export type OperatingSystem = "macos" | "windows" | "linux" | "unknown";

export function detectOS(): OperatingSystem {
  if (typeof navigator === "undefined") return "windows";
  
  const ua = navigator.userAgent.toLowerCase();
  const platform = ((navigator as any).userAgentData?.platform || navigator.platform || "").toLowerCase();

  if (ua.includes("mac") || platform.includes("mac")) {
    return "macos";
  }
  if (ua.includes("win") || platform.includes("win")) {
    return "windows";
  }
  if (ua.includes("linux") || platform.includes("linux")) {
    return "linux";
  }
  return "windows";
}

export function isMacOS(): boolean {
  return detectOS() === "macos";
}

export function isWindows(): boolean {
  return detectOS() === "windows";
}
