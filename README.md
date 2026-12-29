# Mintu (みんと)

> A lightweight living desktop pet, Dynamic Island, and **Mintu Notch** command center for Windows and macOS — built with Tauri 2, Rust, and TypeScript. Zero AI, zero telemetry, 100% private, and ultra-low RAM.

[![Version](https://img.shields.io/badge/version-0.2.6-10B981.svg)](https://github.com/HuseynDeveloper/Mintu/releases/tag/v0.2.6)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB.svg)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-2021-DEA584.svg)](https://www.rust-lang.org)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-blue.svg)](https://github.com/HuseynDeveloper/Mintu/releases)
[![Languages](https://img.shields.io/badge/languages-10%20locales-34D399.svg)](#10-language-localization)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![AI Status](https://img.shields.io/badge/AI-None%20(Pure%20Pet)-blueviolet.svg)](https://github.com/HuseynDeveloper/Mintu)

Mintu is an animated mint-green desktop companion that lives at the top of your screen in your choice of two interface modes: **Classic Mintu** (floating Dynamic Island pill) or **Mintu Notch** (flush top-edge horizontal command center). Hop Mintu out onto your desktop with realistic gravity and momentum physics, control music with real-time synced lyrics, switch Windows audio devices and per-app volumes with genuine app icons, translate text natively across 14 languages, snip screen regions, pick colors with a live loupe, and keep RAM usage minimal on any PC.

---

## What's New in v0.2.6

1. **Dual Interface Modes (`Classic Mintu` & `Mintu Notch`)**: Switch seamlessly in **Settings > Interface Mode**. Enjoy a flush `#000000` top-edge horizontal notch with smooth hover-to-open and auto-close, customizable widgets, and dynamic width resizing.
2. **Audio & System Controls Studio**: Click **Speakers** in Mintu Notch to open a 3-column control studio with Master Volume + presets (`0%`, `35%`, `70%`, `100%`), hardware laptop brightness (`\\.\LCD`), one-click output device switcher (`IPolicyConfig`), global Mic Mute, **Keep Awake**, **Trim RAM**, and a per-app volume mixer with real extracted Windows `.exe` PNG icons (`SHGetFileInfoW`).
3. **Live Synced Lyrics & Next-Gen Music**: Real-time `.lrc` lyrics via LRCLIB, interactive timeline seeking (`-10s` / `+10s` via native SMTC), 4-edge album-reactive Ambilight, and auto-pause on headphone disconnect.
4. **Native WinHTTP Dual-Language Translate (`Ctrl + Alt + T`)**: Editable and pasteable text input with 14-language **Source -> Target** selection, one-click **Swap (`⇄`)**, and a zero-crate Rust `WinHTTP` backend with 3-provider failover (`clients5.google.com`, `MyMemory`, `Google GTX`).
5. **Interactive Region Screen Snip (`Ctrl + Shift + S` / `Ctrl + Alt + P`)**: Drag a crop rectangle anywhere on screen at exact physical DPI coordinates, auto-copy `CF_DIB` to the Windows clipboard, and pin inside Mintu with Copy and Retake actions.
6. **Live Screen Color Picker (`Ctrl + Alt + C`)**: Cursor-following `#HEX` & `RGB` loupe with click-to-copy `#HEX`, `RGB`, `HSL`, and your last 5 picked swatches.
7. **Ultra-Low RAM Engine**: Lean WebView2 startup flags (`--js-flags=--max-old-space-size=64 --renderer-process-limit=1`), automated process-tree `EmptyWorkingSet` trimming across `mintu.exe` and `msedgewebview2.exe`, idle `1x1` canvas release, and capped caches.

---

## Key Features

### 1. Living Desktop Pet & Perching
1. **Fluid Island, Notch & Free Roaming**: Lives in **Classic Mintu** or **Mintu Notch**, or roams freely across your desktop and active window edges (`PerchState`) with gravity, ground bounce, and drag momentum.
2. **Micro-Expressions & Moods**: 15+ vector animation states (idle, walk, happy, sleep, wake, curious, alert, dance, dangle, perch, typing) with spring physics on ears and tail.
3. **Pet Care, Toys & Wardrobe**: Feed cookies, serve tea, give head pats, track daily water intake, toss desktop toys (Falling Star, Bouncing Ball, Paper Plane, Laser Chase, Snack Toss), unlock XP accessories, and import custom PNG skins or equip a Mini Companion Buddy (`Aqua Fish`, `Matcha Cat`, `Star Spark`).
4. **Bass-Reactive Music Dance**: Syncs directly with system media playback so Mintu dances continuously to the beat until the track stops.

### 2. Multi-Functional Command Center
1. **Mintu Notch Home Strip**: Toggleable `Music + Synced Lyrics`, `Calendar & Tasks`, `4x2 Quick Shortcuts`, `Borderless Quick Notes`, and `Pomodoro Focus Timer` widgets.
2. **Dedicated Notch Tabs**: **Home**, **Tray & File Shelf** (drag-and-drop), **Built-in Mintu Runner Game** (0% CPU when closed), **Searchable Clipboard History** (last 15 items with pinning), and **Pet Companion & Care Deck**.
3. **Audio & System Controls Studio**: Master Volume, hardware brightness, output device switcher, per-app mixer with real Windows app icons, global Mic Mute, Keep Awake, and Trim RAM.
4. **Real Windows Toast Notifications**: Captures system notifications via `UserNotificationListener` with `wpndatabase.db` fallback.
5. **Local Weather & Live Hardware HUD**: Battery, CPU, RAM, Disk, Network speed, Caps/Num Lock HUDs, and live weather badges (Open-Meteo).

---

## Global Keyboard Shortcuts (Windows)

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| `Ctrl + Shift + S` | Region Screen Snip | Drag to capture any area at exact DPI, copy to clipboard (`CF_DIB`), and pin. |
| `Ctrl + Alt + P` | Quick Screen Pin | Launches region screen snip / pin widget. |
| `Ctrl + Alt + T` | Instant Translate | Opens dual-language Translate HUD (selected/clipboard text or type directly). |
| `Ctrl + Alt + C` | Screen Color Picker | Opens live cursor loupe (`#HEX`, `RGB`, `HSL` + recent 5 swatches). |
| `Ctrl + Shift + V` | Clipboard History | Opens searchable history of your last 15 clipboard items with pin support. |
| `Ctrl + Shift + N` | Quick Note | Opens the auto-saved local scratchpad. |
| `Ctrl + Shift + M` | Toggle Pet Hub | Opens or closes the 3-tab Mintu Pet Hub. |
| `Ctrl + Alt + M` | Island / Free Mode | Pops Mintu onto the desktop or docks back into the island/notch. |
| `Ctrl + Alt + S` | Settings | Opens Settings directly (interface mode, widgets, skins, language). |
| `Alt + Space` | Quick Launcher | Opens Spotlight-style inline math, currency, and unit converter. |
| `Ctrl + Shift + D` | Debug Panel | Toggles runtime diagnostic tools and animation tester. |
| Double-Click Pet | Hop Out / Dock Back | Double-click Mintu to toggle between desktop roaming and island/notch. |

---

## 10-Language Localization

Complete UI and tool translation parity verified across 10 languages:
**Azerbaijani (`AZ`)**, **English (`EN`)**, **Turkish (`TR`)**, **Russian (`RU`)**, **Hindi (`HI`)**, **Chinese (`ZH`)**, **Spanish (`ES`)**, **German (`DE`)**, **Japanese (`JA`)**, and **Vietnamese (`VI`)**.

---

## Architecture & Tech Stack

```text
Mintu v0.2.6 Architecture (Zero AI, Ultra-Low RAM)
├── Transparent Screen Overlay (Tauri v2 + WebView2 / WebKit)
│   ├── Dual shell: Classic Mintu (Dynamic Island) & Mintu Notch (Flush Top Bar)
│   ├── Custom spring morphing engine + smooth hover open/close
│   ├── Vector SVG pet animation engine with window-edge perching
│   ├── Full-screen DPI-exact Region Snip & Color Loupe overlays
│   └── Zero-waste idle cleanup (1x1 particle canvas, capped caches)
│
├── Native Core (Rust 2021)
│   ├── translate.rs        -> Zero-crate WinHTTP 3-provider translation engine
│   ├── volume.rs           -> WASAPI master/app mixer, IPolicyConfig & real .exe PNG icon extraction
│   ├── system_events.rs    -> Brightness (\\.\LCD), Keep Awake, DPI capture & process-tree RAM trimmer
│   ├── media.rs            -> Windows SMTC playback metadata, controls & seeking
│   ├── notifications.rs    -> Real Windows toast listener + wpndatabase.db fallback
│   ├── hotkeys.rs          -> Global Win32 RegisterHotKey listener
│   ├── window_walker.rs    -> Active window tracking for pet perching & roaming
│   └── storage.rs          -> Local SQLite persistence (reminders, stats)
│
└── Frontend Engine (TypeScript + Vite)
    ├── NotchHubRenderer & IslandContent modular UI
    ├── LyricsService (local LRC parser + LRCLIB sync)
    ├── EdgeAmbilight (4-edge album-reactive glow)
    ├── PetCare, XP/Wardrobe, Wellness & DailyRecap managers
    └── 10-language i18n dictionary with 100% key parity
```

---

## Installation & Downloads

Pre-built release packages are available on the [GitHub Releases page](https://github.com/HuseynDeveloper/Mintu/releases/tag/v0.2.6):

| File | Platform | Size | SHA-256 |
| :--- | :--- | :--- | :--- |
| `Mintu_0.2.6_x64-setup.exe` | Windows x64 Installer (Recommended) | 5.52 MiB (`5,789,070` bytes) | `EEADB7D14BABC1953C9E7AAA6778D8C31EA50D7DD3793FC753518A3A6BD71AB3` |
| `Mintu-v0.2.6-portable.zip` | Windows x64 Portable ZIP | 7.76 MiB (`8,138,080` bytes) | `0B1FFFB813AF10402F1ADCBEE9CD74FA818B3D15A995179038008F7672032580` |
| `mintu.exe` | Windows x64 Standalone EXE | 26.97 MiB (`28,278,927` bytes) | `47EFF9033A0E3200A804342D3220E8327DA064F52E5B19A47F2BAD1D4A62B503` |
| `Mintu-v0.2.6-macOS.zip` | macOS Source & Build Kit (Apple Silicon & Intel) | 1.04 MiB (`1,091,342` bytes) | `5A72ADB10D20BC197413C4BB6D444C74E282C3435CD8C4C5DB418396E8435721` |

For macOS users: download `Mintu-v0.2.6-macOS.zip`, unzip it, and run `build-macos.command` (see [MACOS_BUILD_GUIDE.md](MACOS_BUILD_GUIDE.md) for details).

---

## Building from Source

### Prerequisites
1. Node.js (v18, v20, or v22)
2. Rust toolchain (stable 1.78+)
3. Platform build tools:
   1. Windows: Microsoft Visual Studio C++ Build Tools (or MinGW-w64)
   2. macOS: Xcode Command Line Tools (`xcode-select --install`)

### Build Steps
```bash
# 1. Clone the repository
git clone https://github.com/HuseynDeveloper/Mintu.git
cd Mintu

# 2. Install dependencies
npm install

# 3. Run automated unit tests
npm test

# 4. Run in live development mode
npm run tauri dev

# 5. Build production package
npm run tauri build
```

---

## Privacy & Performance

1. **Zero AI & Zero Telemetry**: No analytics, no ads, no tracking, and no cloud accounts. Optional network requests are only made when you explicitly use Weather, Live Synced Lyrics (`lrclib.net`), or Instant Translate.
2. **Ultra-Low Memory Footprint**: Engineered with lean WebView2 startup flags, periodic process-tree working-set trimming, and aggressive idle resource cleanup.
3. **Strict Zero-Emoji Interface**: Clean typography, monochrome icons, and native dark-mode polish.

---

## Community & Feedback

Join the discussion, share screenshots, or suggest features on [GitHub Discussions](https://github.com/HuseynDeveloper/Mintu/discussions).

---

## License

Mintu is licensed under the [MIT License](LICENSE). Copyright 2026 Mintu Contributors.
