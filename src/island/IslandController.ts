/**
 * Dynamic Island Controller
 * Liquid spring physics morphing of width, height, corner radius.
 * Coordinates slot transitions and pet synchronization.
 */

import { Spring1D, SpringPresets } from "../pet/physics/Spring";
import { PetRenderer } from "../pet/PetRenderer";
import { AnimationController } from "../pet/AnimationController";
import { IslandContentRenderer, NotificationPayload } from "./IslandContent";
import { eventBus } from "../core/EventBus";
import { appBridge } from "../core/AppBridge";
import { timerEngine } from "../modules/timer/TimerEngine";
import { MusicAmbientParticles } from "./MusicAmbientParticles.ts";

export interface IslandDimensions {
  width: number;
  height: number;
  radius: number;
}

export const IslandDimensionsPresets: Record<string, IslandDimensions> = {
  collapsed: { width: 126, height: 38, radius: 19 },
  idle: { width: 194, height: 44, radius: 22 },
  peek: { width: 208, height: 48, radius: 24 },
  docking: { width: 184, height: 48, radius: 24 },
  "empty-pill": { width: 88, height: 26, radius: 13 },
  notification: { width: 376, height: 58, radius: 29 },
  "notification-actions": { width: 376, height: 114, radius: 28 },
  expanded: { width: 408, height: 472, radius: 28 },
  timer: { width: 340, height: 54, radius: 27 },
  music: { width: 356, height: 58, radius: 28 },
  "music-expanded": { width: 396, height: 236, radius: 28 },
  volume: { width: 292, height: 48, radius: 24 },
  hud: { width: 318, height: 50, radius: 25 },
  shelf: { width: 388, height: 236, radius: 26 },
  clipboard: { width: 408, height: 282, radius: 26 },
  memo: { width: 424, height: 272, radius: 26 },
  mixer: { width: 396, height: 268, radius: 26 },
  privacy: { width: 364, height: 64, radius: 28 },
  translate: { width: 418, height: 222, radius: 26 },
  pin: { width: 384, height: 254, radius: 26 },
};

export class IslandController {
  public readonly el: HTMLElement;
  public readonly ambientGlowEl: HTMLElement;
  public readonly musicParticles: MusicAmbientParticles;
  public readonly content: IslandContentRenderer;
  private petRenderer: PetRenderer;
  private animController: AnimationController;
  private currentTrackTitle: string = "";

  private currentState: string = "idle";
  private springWidth = new Spring1D(172, SpringPresets.liquid);
  private springHeight = new Spring1D(44, SpringPresets.liquid);
  private springRadius = new Spring1D(22, SpringPresets.liquid);

  private notifTimeout: number | null = null;
  public isHovered: boolean = false;

  constructor(petRenderer: PetRenderer, animController: AnimationController) {
    this.petRenderer = petRenderer;
    this.animController = animController;

    this.ambientGlowEl = document.createElement("div");
    this.ambientGlowEl.className = "island-music-ambient-glow";
    this.ambientGlowEl.style.width = "172px";
    this.ambientGlowEl.style.height = "44px";
    this.ambientGlowEl.style.borderRadius = "22px";

    this.musicParticles = new MusicAmbientParticles();

    this.el = document.createElement("div");
    this.el.className = "mintu-island";
    this.el.style.width = "172px";
    this.el.style.height = "44px";
    this.el.style.borderRadius = "22px";
    this.content = new IslandContentRenderer();
    this.el.appendChild(this.content.container);

    // Wire content dynamic resize & collapse
    this.content.onRequestResize = (w: number, h: number) => {
      if (this.currentState.startsWith("expanded") || this.currentState === "translate" || this.currentState === "music-expanded" || this.currentState === "mixer") {
        this.springWidth.setTarget(w);
        this.springHeight.setTarget(h);
      }
    };
    this.content.onRequestCollapse = () => {
      this.setState("idle");
    };

    // Esc collapses expanded island or resets to idle
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (this.currentState === "music-expanded") {
          this.setState(this.content.getIsMusicPlaying() ? "music" : "idle");
          return;
        }
        if (
          this.currentState.startsWith("expanded") ||
          this.currentState === "shelf" ||
          this.currentState === "clipboard" ||
          this.currentState === "memo" ||
          this.currentState === "mixer" ||
          this.currentState === "privacy" ||
          this.currentState === "translate" ||
          this.currentState === "pin" ||
          this.currentState === "volume" ||
          this.currentState === "hud" ||
          this.currentState === "context" ||
          this.currentState === "notification" ||
          this.currentState === "notification-actions"
        ) {
          this.content.onRequestCollapse?.();
          this.setState("idle");
        }
      }
    });

    // Mount pill pet renderer
    this.petRenderer.container.classList.add("island-pet");
    this.el.appendChild(this.petRenderer.container);

    // Listen to state transition requests from ActivityManager or other modules
    eventBus.on("island:request-state", (state: string) => {
      this.setState(state);
    });

    eventBus.on("island:idle-badges-changed", () => {
      if (this.currentState === "idle" || this.currentState === "peek") {
        const base = IslandDimensionsPresets[this.currentState] || IslandDimensionsPresets.idle;
        this.springWidth.setTarget(this.content.getDesiredIdleWidth(base.width));
      }
    });

    eventBus.on("settings:outside-behavior-changed", () => {
      if (this.isMintuOutside) {
        this.setOutside(true);
      }
    });

    eventBus.on("music:ambient-update", (media: any) => {
      this.setMusicAmbient(media);
    });

    this.setupInteractions();
    this.setState("idle");
  }

  private setupInteractions(): void {
    // Hover peek behavior
    this.el.addEventListener("mouseenter", () => {
      this.isHovered = true;
      if (this.currentState === "idle" || this.currentState === "collapsed") {
        this.setState("peek");
      }
    });

    this.el.addEventListener("mouseleave", () => {
      this.isHovered = false;
      if (this.currentState === "peek") {
        this.setState("idle");
      }
    });

    // Click on island (e.g. idle -> expand AI chat, or collapsed -> idle)
    this.el.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      // Don't expand/collapse if clicking inside interactive buttons or inputs or notification
      if (
        target.closest(".notif-btn") ||
        target.closest(".slot-notification") ||
        target.closest(".music-btn") ||
        target.closest(".chip-btn") ||
        target.closest("button") ||
        target.closest("input") ||
        target.closest("select") ||
        target.closest("textarea") ||
        target.closest(".slot-expanded") ||
        target.closest(".slot-shelf") ||
        target.closest(".slot-clipboard") ||
        target.closest(".slot-music-expanded") ||
        target.closest(".slot-volume") ||
        target.closest(".slot-hud") ||
        target.closest(".slot-memo") ||
        target.closest(".slot-mixer") ||
        target.closest(".slot-privacy") ||
        target.closest(".slot-translate") ||
        target.closest(".slot-pin")
      ) {
        return;
      }

      if (this.isMintuOutside || this.currentState === "empty-pill") {
        eventBus.emit("app:toggle-mode", {});
        return;
      }

      if (this.currentState === "idle" || this.currentState === "peek") {
        if (this.content.hasMusicSession()) {
          this.setState("music-expanded");
        } else {
          this.setState("expanded");
        }
      } else if (this.currentState === "music") {
        this.setState("music-expanded");
      } else if (this.currentState === "collapsed") {
        this.setState("idle");
      }
    });

    // Handle notification button actions
    this.el.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest(".notif-btn") as HTMLElement;
      if (btn && btn.dataset.actionId) {
        eventBus.emit("island:notification-action", { actionId: btn.dataset.actionId });
        this.setState("idle");
      }
    });

    // Double-click to toggle collapse or return to idle (only when in idle/peek, never when expanded)
    this.el.addEventListener("dblclick", (e) => {
      const target = e.target as HTMLElement;
      if (
        target.closest(".slot-expanded") ||
        target.closest(".slot-shelf") ||
        target.closest(".slot-music-expanded") ||
        target.closest("button") ||
        target.closest("input") ||
        target.closest("select") ||
        target.closest("textarea") ||
        this.currentState.startsWith("expanded") ||
        this.currentState === "shelf" ||
        this.currentState === "music-expanded"
      ) {
        return;
      }
      if (this.currentState === "idle" || this.currentState === "peek") {
        this.setState("collapsed");
      } else if (this.currentState === "collapsed") {
        this.setState("idle");
      }
    });
  }

  getState(): string {
    return this.currentState;
  }

  setState(name: string): void {
    const prev = this.currentState;
    this.currentState = name;

    const targetDims = IslandDimensionsPresets[name] || IslandDimensionsPresets.idle;
    const targetWidth =
      name === "idle" || name === "peek"
        ? this.content.getDesiredIdleWidth(targetDims.width)
        : targetDims.width;
    this.springWidth.setTarget(targetWidth);
    this.springHeight.setTarget(targetDims.height);
    this.springRadius.setTarget(targetDims.radius);

    // Update content slots
    const slotKey = name === "notification-actions" ? "notification" : name;
    this.content.showSlot(slotKey);

    // Sync Pet state to Island state
    this.syncPetToIslandState(name);

    if (
      name.startsWith("expanded") ||
      name === "memo" ||
      name === "shelf" ||
      name === "clipboard" ||
      name === "mixer" ||
      name === "translate" ||
      name === "pin" ||
      name === "music-expanded"
    ) {
      requestAnimationFrame(() => {
        appBridge.focusMainWindow();
      });
    }

    if (prev) {
      this.el.classList.remove(`state-${prev}`);
    }
    this.el.classList.add(`state-${name}`);
    this.el.classList.toggle("expanded", name === "expanded" || name.startsWith("expanded"));
    this.el.dataset.state = name;

    if (prev.startsWith("notification") && !name.startsWith("notification")) {
      eventBus.emit("island:notification-dismissed", {});
    }

    eventBus.emit("island:state-change", { from: prev, to: name });
  }

  notify(payload: NotificationPayload): void {
    this.content.setNotification(payload);

    if (this.notifTimeout) clearTimeout(this.notifTimeout);

    const hasActions = payload.actions && payload.actions.length > 0;
    const targetState = hasActions ? "notification-actions" : "notification";

    this.setState(targetState);
    eventBus.emit("island:notification-appeared", { isFocusMode: timerEngine.isFocusModeActive() });

    // Auto-dismiss after 6.5s if not clicked
    this.notifTimeout = window.setTimeout(() => {
      if (this.currentState.startsWith("notification")) {
        this.setState("idle");
      }
    }, 6500);
  }

  private syncPetToIslandState(islandState: string): void {
    switch (islandState) {
      case "collapsed":
        this.animController.setState("sleep", 0.4);
        break;
      case "idle":
        this.animController.setState("idle", 0.3);
        break;
      case "peek":
        this.animController.setState("curious", 0.2);
        break;
      case "notification":
        this.animController.setState("alert", 0.2);
        break;
      case "notification-actions":
        this.animController.setState("think", 0.25);
        break;
      case "expanded":
        this.animController.setState("think", 0.3);
        break;
      case "timer":
        this.animController.setState("headphones-focus", 0.3);
        break;
      case "music":
      case "music-expanded":
        this.animController.setState("dance", 0.3);
        break;
      case "volume":
      case "hud":
        this.animController.setState("curious", 0.2);
        break;
      case "shelf":
        this.animController.setState("happy", 0.25);
        break;
      case "clipboard":
        this.animController.setState("think", 0.25);
        break;
      case "consent":
        this.animController.setState("curious", 0.3);
        break;
      case "context":
        this.animController.setState("think", 0.3);
        break;
      case "blocked":
        this.animController.setState("alert", 0.2);
        break;
      case "answer-ready":
        this.animController.setState("happy", 0.25);
        break;
      case "reading":
        this.animController.setState("think", 0.3);
        break;
      case "translate":
        this.animController.setState("curious", 0.3);
        break;
      case "tool-approval":
        this.animController.setState("curious", 0.3);
        break;
      case "cloud-consent":
        this.animController.setState("curious", 0.3);
        break;
      case "memo":
        this.animController.setState("think", 0.3);
        break;
      case "mixer":
        this.animController.setState("curious", 0.25);
        break;
      case "privacy":
        this.animController.setState("alert", 0.2);
        break;
      case "pin":
        this.animController.setState("curious", 0.25);
        break;
      default:
        this.animController.setState("idle");
    }
  }

  private isMintuOutside: boolean = false;

  setOutside(outside: boolean): void {
    this.isMintuOutside = outside;
    const petAnchor = this.petRenderer.container;
    if (outside) {
      petAnchor.style.display = "none";
      const outsideSetting = localStorage.getItem("mintu_outside_behavior") || localStorage.getItem("mintu_island_outside_mode") || "empty-pill";
      if (outsideSetting === "hide" || outsideSetting === "hidden") {
        this.el.classList.add("hidden-outside");
      } else {
        this.el.classList.remove("hidden-outside");
        this.el.classList.add("empty-outside");
        this.setState("empty-pill");
      }
    } else {
      petAnchor.style.display = "inline-flex";
      this.el.classList.remove("hidden-outside", "empty-outside", "docking-ready");
      this.setState("idle");
    }
  }

  setDockingReady(ready: boolean): void {
    if (ready) {
      this.el.classList.add("docking-ready");
      this.setState("docking");
    } else {
      this.el.classList.remove("docking-ready");
      if (this.isMintuOutside) {
        this.setState("empty-pill");
      } else {
        this.setState("idle");
      }
    }
  }

  triggerPopRipple(): void {
    this.el.classList.remove("island-pop-ripple");
    void this.el.offsetWidth; // trigger reflow
    this.el.classList.add("island-pop-ripple");
    setTimeout(() => this.el.classList.remove("island-pop-ripple"), 450);
  }

  triggerDockEnterOvershoot(): void {
    this.springWidth.velocity = 600;
    this.springHeight.velocity = -250;
    this.triggerPopRipple();
  }

  public setMusicAmbient(media: { is_playing?: boolean; title?: string; artist?: string; thumbnail_base64?: string | null }): void {
    if (!media || !media.is_playing) {
      this.ambientGlowEl.classList.remove("active");
      this.musicParticles.setPlaying(false);
      return;
    }

    const isNewTrack = media.title && media.title !== this.currentTrackTitle;
    if (media.title) {
      this.currentTrackTitle = media.title;
    }

    if (isNewTrack || !this.currentTrackTitle) {
      this.musicParticles.updateAlbumArt(media.thumbnail_base64);
    }
    this.musicParticles.setPlaying(true);

    const [r, g, b] = this.musicParticles.getPrimaryRgb();
    this.ambientGlowEl.style.backgroundImage = "none";
    this.ambientGlowEl.style.background = `radial-gradient(ellipse at 50% 50%, rgba(${r}, ${g}, ${b}, 0.35) 0%, rgba(${r}, ${g}, ${b}, 0) 75%)`;
    this.ambientGlowEl.classList.add("active");
  }

  private lastRenderedW: number = -1;
  private lastRenderedH: number = -1;
  private lastRenderedR: number = -1;

  update(dtSec: number): void {
    const settledW = this.springWidth.update(dtSec);
    const settledH = this.springHeight.update(dtSec);
    const settledR = this.springRadius.update(dtSec);

    const w = settledW ? Math.round(this.springWidth.value) : Math.round(this.springWidth.value * 2) / 2;
    const h = settledH ? Math.round(this.springHeight.value) : Math.round(this.springHeight.value * 2) / 2;
    const r = settledR ? Math.round(this.springRadius.value) : Math.round(this.springRadius.value * 2) / 2;

    if (w !== this.lastRenderedW || h !== this.lastRenderedH || r !== this.lastRenderedR) {
      this.lastRenderedW = w;
      this.lastRenderedH = h;
      this.lastRenderedR = r;

      const wStr = `${w}px`;
      const hStr = `${h}px`;
      const rStr = `${r}px`;

      this.el.style.width = wStr;
      this.el.style.height = hStr;
      this.el.style.borderRadius = rStr;

      this.ambientGlowEl.style.width = wStr;
      this.ambientGlowEl.style.height = hStr;
      this.ambientGlowEl.style.borderRadius = rStr;

      this.musicParticles.setIslandBounds(w, h);
    }
  }
}
