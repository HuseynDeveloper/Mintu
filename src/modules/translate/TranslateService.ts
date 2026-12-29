/**
 * Instant Highlight-to-Translate & Inline Explain Service
 * Translates highlighted desktop text into the user's target language cleanly inside the Dynamic Island.
 */

import { tryEvaluateInline } from "../../core/InlineEvaluator.ts";

export interface TranslationResult {
  sourceText: string;
  translatedText: string;
  detectedLang: string;
  targetLang: string;
  isOfflineEval?: boolean;
}

export async function translateText(text: string, targetLang: string = "az"): Promise<TranslationResult> {
  const clean = text.trim();
  if (!clean) {
    return {
      sourceText: "",
      translatedText: "",
      detectedLang: "auto",
      targetLang,
    };
  }

  // Fast offline path for math/unit/currency expressions
  const inlineEval = tryEvaluateInline(clean);
  if (inlineEval) {
    return {
      sourceText: clean,
      translatedText: inlineEval,
      detectedLang: "calc",
      targetLang,
      isOfflineEval: true,
    };
  }

  const clipped = clean.slice(0, 1200);
  const apiLang = targetLang === "zh" ? "zh-CN" : targetLang;

  // Primary free endpoint (gtx)
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(apiLang)}&dt=t&q=${encodeURIComponent(clipped)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const translated = data[0]
          .map((seg: any) => (Array.isArray(seg) ? seg[0] || "" : ""))
          .join("")
          .trim();
        const detected = typeof data[2] === "string" ? data[2] : "auto";
        if (translated) {
          return {
            sourceText: clipped,
            translatedText: translated,
            detectedLang: detected,
            targetLang,
          };
        }
      }
    }
  } catch {
    // Fall through to MyMemory backup
  }

  // Backup free endpoint (MyMemory)
  try {
    const pairLang = apiLang === "az" ? "en|az" : `en|${apiLang}`;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clipped.slice(0, 480))}&langpair=${encodeURIComponent(pairLang)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      const translated = json?.responseData?.translatedText;
      if (typeof translated === "string" && translated.trim()) {
        return {
          sourceText: clipped,
          translatedText: translated.trim(),
          detectedLang: "en",
          targetLang,
        };
      }
    }
  } catch {}

  return {
    sourceText: clipped,
    translatedText: clipped,
    detectedLang: "offline",
    targetLang,
  };
}
