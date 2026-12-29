/**
 * Mintu Main Window Entry Point (Unified Overlay Architecture)
 * Combines Dynamic Island at top-center and Desktop Pet layer in one shared
 * screen-space coordinate system. Eliminates window-border clipping and ghost pet duplicates.
 *
 * Pet Location State Machine:
 * inIsland -> leaving -> free -> dragging -> approaching -> entering -> inIsland
 */

import { PetRenderer } from "./pet/PetRenderer";
import { AnimationController } from "./pet/AnimationController";
import { IslandController } from "./island/IslandController";
import { BehaviorScheduler } from "./pet/behavior/BehaviorScheduler";
import { PhysicsBody } from "./pet/physics/Gravity";
import { SpeechBubble } from "./ui/SpeechBubble";
import { HitTester } from "./core/HitTester";
import { appBridge } from "./core/AppBridge";
import { DebugPanel } from "./ui/DebugPanel";
import { skinLoader } from "./pet/skins/SkinLoader";
import { eventBus } from "./core/EventBus";
import { activityManager } from "./core/ActivityManager";
import { xpManager } from "./gamification/XPManager";
import { soundEngine } from "./core/SoundEngine";
import { wellnessManager } from "./productivity/WellnessManager";
import { dailyRecapManager } from "./productivity/DailyRecap";
import { i18n } from "./core/i18n";
import { quickLauncher } from "./modules/launcher/QuickLauncher";
import { typingStreakTracker } from "./pet/TypingStreakTracker";
import { flappyMintu } from "./modules/minigame/FlappyMintu";
import { TopEdgeGlow } from "./effects/TopEdgeGlow";
import { MiniBuddy, MiniBuddyType } from "./pet/MiniBuddy";
import type { WeatherSnapshot } from "./core/WeatherService";

export type PetLocation =
  | "inIsland"
  | "leaving"
  | "free"
  | "dragging"
  | "approaching"
  | "entering";

class MintuApp {
  // Island Components
  private islandPetRenderer: PetRenderer;
  private islandAnimController: AnimationController;
  private islandController: IslandController;
  private islandBehaviorScheduler: BehaviorScheduler;

  // Free Desktop Components
  private freePetRenderer: PetRenderer;
  private freeAnimController: AnimationController;
  private freePhysics: PhysicsBody;
  private freeBehaviorScheduler: BehaviorScheduler;
  private speechBubble: SpeechBubble;

  // Core Managers
  private hitTester: HitTester;
  private debugPanel: DebugPanel;

  // Lifecycle & State
  private lastTimeSec: number = 0;
  private isRunning: boolean = true;
  private currentMode: "island" | "free" = "island";
  private petLocation: PetLocation = "inIsland";

  // Dragging & Docking Physics
  private isPointerDown: boolean = false;
  private pointerDownPos = { x: 0, y: 0 };
  private pointerDownTime: number = 0;
  private dragFollowX: number = 0;
  private dragFollowY: number = 0;

  // Suction / Arc transitions
  private transitionStartTime: number = 0;
  private transitionDuration: number = 0.28;
  private transitionStartPos = { x: 0, y: 0 };
  private transitionStartScale: number = 1.0;
  private hasShownLandingHint: boolean = false;

  // Chase Cursor Mini-Game
  private isChasingCursor: boolean = false;
  private chaseTargetPos: { x: number; y: number } | null = null;
  private chasePollTimer: number | null = null;
  private chaseCelebrateUntil: number = 0;
  private laserDotEl: HTMLElement | null = null;

  // Catch Falling Star Desktop Toy
  private starEl: HTMLElement | null = null;
  private starPos: { x: number; y: number; vy: number; phase: number } | null = null;

  // Desktop Physics Toys (Bouncing Ball & Toss Snack)
  private ballEl: HTMLElement | null = null;
  private ballPos: { x: number; y: number; vx: number; vy: number; rot: number; expiresAt: number } | null = null;
  private snackEl: HTMLElement | null = null;
  private snackPos: { x: number; y: number; vx: number; vy: number } | null = null;

  // Global Cursor Eyes & Window Context Perching
  private lastContextAccessory: string | null = null;
  private currentWeatherSnap: WeatherSnapshot | null = null;
  private studyBuddyActive: boolean = false;
  private micActive: boolean = false;
  private batteryLowActive: boolean = false;
  private lastChargingState: boolean | null = null;
  private lastLowBatNotifyAt: number = 0;
  private lastTabQuipAt: number = 0;
  private transientAccessoryOverride: { acc: string; until: number } | null = null;
  private fullscreenAutoHide: boolean = true;
  private isFullscreenActive: boolean = false;

  // v0.2.6 Top Edge Glow, 2nd Mini Buddy & Paper Plane Toy
  private topEdgeGlow: TopEdgeGlow;
  private freeMiniBuddy: MiniBuddy;
  private islandMiniBuddy: MiniBuddy;
  private planeEl: HTMLElement | null = null;
  private planePos: { x: number; y: number; vx: number; vy: number; phase: number; expiresAt: number } | null = null;

  private computeGroundY(areaHeight?: number, scale?: number): number {
    const vh = window.innerHeight;
    if (areaHeight && scale && scale > 0) {
      const logicalH = Math.round(areaHeight / scale);
      return Math.max(100, Math.min(vh - 160, logicalH - 160));
    }
    return Math.max(100, vh - 160);
  }

  constructor() {
    // ==========================================
    // 1. Initialize Island & Island Pet Anchor
    // ==========================================
    this.islandPetRenderer = new PetRenderer(true);
    this.islandAnimController = new AnimationController();
    this.islandController = new IslandController(this.islandPetRenderer, this.islandAnimController);
    this.islandBehaviorScheduler = new BehaviorScheduler(this.islandAnimController, false);

    const islandViewport = document.getElementById("island-viewport")!;
    this.topEdgeGlow = new TopEdgeGlow();
    islandViewport.appendChild(this.topEdgeGlow.el);
    islandViewport.appendChild(this.islandController.ambientGlowEl);
    islandViewport.appendChild(this.islandController.musicParticles.canvas);
    islandViewport.appendChild(this.islandController.el);

    this.islandMiniBuddy = new MiniBuddy(true);
    this.islandController.el.querySelector(".idle-content-row")?.appendChild(this.islandMiniBuddy.el);

    // ==========================================
    // 2. Initialize Free Desktop Pet & Physics
    // ==========================================
    this.freePetRenderer = new PetRenderer(false);
    this.freeAnimController = new AnimationController();

    const freeViewport = document.getElementById("free-viewport")!;
    const freePetEl = this.freePetRenderer.container;
    freePetEl.style.display = "none"; // Initially hidden inside island
    freeViewport.appendChild(freePetEl);

    this.freeMiniBuddy = new MiniBuddy(false);
    freeViewport.appendChild(this.freeMiniBuddy.el);

    // Speech bubble
    this.speechBubble = new SpeechBubble();
    freeViewport.appendChild(this.speechBubble.el);

    // Ground level just above taskbar, strictly bound to current viewport
    const initX = Math.max(100, window.innerWidth - 180);
    const initialGroundY = this.computeGroundY();

    this.freePhysics = new PhysicsBody(initX, initialGroundY, {
      groundY: initialGroundY,
      gravity: 1900,
      bounce: 0.35,
      onLand: (impact) => {
        if (this.freePhysics.attachedPlatform && this.freePhysics.perchSitting) {
          this.freeAnimController.setState("perch", 0.16);
          return;
        }
        if (impact > 120) {
          this.freeAnimController.impactVelocity = impact;
          this.freeAnimController.setState("landing", 0.12);
          setTimeout(() => {
            if (this.freeAnimController.getStateName() === "landing") {
              this.freeAnimController.setState("idle", 0.25);
            }
          }, 550);

          if (!this.hasShownLandingHint) {
            this.hasShownLandingHint = true;
            this.speechBubble.say(
              i18n.t().petHub.landingHint,
              5500
            );
            this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
          }
        }
      },
    });

    this.freeBehaviorScheduler = new BehaviorScheduler(this.freeAnimController, true);

    // ==========================================
    // 3. Setup Hit-Testing for Click-Through
    // ==========================================
    this.hitTester = new HitTester("main");
    this.hitTester.register(this.islandController.el);

    // ==========================================
    // 4. Setup Developer Panel
    // ==========================================
    this.debugPanel = new DebugPanel({
      onSetPetState: (st) => {
        if (this.petLocation === "inIsland") {
          this.islandAnimController.setState(st);
        } else {
          this.freeAnimController.setState(st);
        }
      },
      onSetIslandState: (st) => this.islandController.setState(st),
      onNotify: (type) => {
        if (type === "powershell") {
          this.islandController.notify({
            appName: "Windows PowerShell",
            title: "Windows PowerShell",
            text: "Script completed with exit code 0",
          });
        } else if (type === "discord") {
          this.islandController.notify({
            appName: "Discord",
            title: "Sarah Jenkins",
            text: "Hey Mintu! Did you test the notification clicks?",
          });
        } else if (type === "chrome") {
          this.islandController.notify({
            appName: "Google Chrome",
            title: "Google Chrome",
            text: "GitHub: Pull request #42 approved",
          });
        } else if (type === "unknown") {
          this.islandController.notify({
            appName: "SystemWorker",
            title: "Task Scheduler",
            text: "Background sync finished.",
          });
        } else if (type === "actions" || type === true) {
          this.islandController.notify({
            appName: "Visual Studio Code",
            title: "Build Succeeded",
            text: "All 18 unit tests passed cleanly.",
            actions: [
              { id: "explain", label: "Explain" },
              { id: "fix", label: "Fix it", primary: true },
            ],
          });
        } else {
          this.islandController.notify({
            appName: "Discord",
            title: "Discord",
            text: "From: Sarah 'Hey there!'",
          });
        }
      },
      onSay: (text) => {
        this.speechBubble.say(text, 4500);
      },
      onToggleMode: (mode) => this.setMode(mode),
      onSetAccessory: (acc) => {
        this.islandAnimController.setAccessory(acc as any);
        this.freeAnimController.setAccessory(acc as any);
      },
      onToggleHitOverlay: () => this.hitTester.toggleDebugOverlay(),
      onToggleSlotOverlay: () => this.islandController.el.classList.toggle("island-debug-slots"),
      onForceLeaveIsland: () => this.leaveIsland(),
      onForceEnterIsland: () => this.enterIslandDirectly(),
    });

    document.body.appendChild(this.debugPanel.el);
    this.debugPanel.onVisibilityChange = (visible) => {
      if (visible) {
        this.hitTester.register(this.debugPanel.el);
      } else {
        this.hitTester.unregister(this.debugPanel.el);
      }
    };

    eventBus.on("settings:dev-panel-changed", (enabled: boolean) => {
      this.debugPanel.setDevPanelEnabled(enabled);
    });

    eventBus.on("hit:register-element", (targetEl: HTMLElement) => {
      if (targetEl) this.hitTester.register(targetEl);
    });
    eventBus.on("hit:unregister-element", (targetEl: HTMLElement) => {
      if (targetEl) this.hitTester.unregister(targetEl);
    });

    // Guard against WebView2 sleep / idle throttling after 5+ minutes
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        this.lastTimeSec = performance.now() / 1000;
        this.hitTester.update(true);
      }
    });
    window.setInterval(() => {
      this.hitTester.update();
    }, 2000);

    // ==========================================
    // 5. Interactions, Bridge & Public API
    // ==========================================
    this.setupInteractions();
    this.setupBridge();
    this.exposePublicApi();

    // Query real monitor work area to set taskbar ground level (scaled for DPI)
    appBridge.getWorkArea().then((area) => {
      if (area && area.height) {
        this.freePhysics.setGroundY(this.computeGroundY(area.height, area.scale_factor));
      }
    }).catch(() => {});

    // Milestone 8: Apply equipped accessory & custom PNG skin from wardrobe
    const customPng = skinLoader.getCustomSkinPng();
    if (customPng) {
      this.islandPetRenderer.setCustomSkin(customPng);
      this.freePetRenderer.setCustomSkin(customPng);
    }
    this.resolveAndApplyContextualAccessory();

    // Start in clean compact Dynamic Island pill
    this.islandController.setState("idle");

    // ==========================================
    // 6. Start Unified 60fps Animation Loop
    // ==========================================
    this.lastTimeSec = performance.now() / 1000;
    requestAnimationFrame((t) => this.animationLoop(t / 1000));
  }

  // ==========================================
  // Island & Pet Handoff State Machine (0.3)
  // ==========================================

  private getIslandDockPos(): { x: number; y: number } {
    const b = this.islandController.el.getBoundingClientRect();
    return {
      x: b.left + 24, // Left pet anchor position inside island
      y: b.top + b.height / 2,
    };
  }

  public leaveIsland(): void {
    if (this.petLocation !== "inIsland") return;

    this.petLocation = "leaving";
    activityManager.setMintuOutside(true);

    // Anticipation squash ripple on island pill
    this.islandController.triggerPopRipple();
    this.islandController.setOutside(true);

    // Position free pet at island dock position
    const dock = this.getIslandDockPos();
    this.freePhysics.x = dock.x;
    this.freePhysics.y = dock.y;
    this.freePhysics.vx = (Math.random() - 0.5) * 80;
    this.freePhysics.vy = -380; // Pop upward along arc
    this.freePhysics.isGrounded = false;

    // Show free pet container
    const el = this.freePetRenderer.container;
    el.style.display = "inline-flex";
    el.style.transform = `translate3d(${dock.x}px, ${dock.y}px, 0)`;

    this.freeAnimController.setState("happy", 0.15);

    this.hitTester.register(el);
    this.hitTester.register(this.speechBubble.el);

    this.currentMode = "free";
    appBridge.setAppMode("free");
  }

  public enterIslandDirectly(): void {
    if (this.petLocation === "inIsland" || this.petLocation === "entering") return;

    this.petLocation = "entering";
    this.transitionStartTime = performance.now() / 1000;
    this.transitionDuration = 0.28;
    this.transitionStartPos = { x: this.freePhysics.x, y: this.freePhysics.y };
    this.transitionStartScale = 1.0;

    this.freeAnimController.setState("curious", 0.1);
    this.speechBubble.hide();

    // Island opens magnetic docking slot
    this.islandController.setDockingReady(true);
  }

  private finishEnteringIsland(): void {
    this.setChaseCursor(false);
    this.clearFallingStar();
    this.clearPhysicsToys();
    this.freePhysics.perchSitting = false;
    this.petLocation = "inIsland";
    activityManager.setMintuOutside(false);

    // Hide free pet container
    const el = this.freePetRenderer.container;
    el.style.display = "none";
    this.hitTester.unregister(el);
    this.hitTester.unregister(this.speechBubble.el);

    // Island settles with spring overshoot and happy wiggle
    this.islandController.setOutside(false);
    this.islandController.triggerDockEnterOvershoot();
    this.islandAnimController.setState("idle", 0.2);

    this.currentMode = "island";
    appBridge.setAppMode("island");
    this.hasShownLandingHint = false;
  }

  // ==========================================
  // Mouse & Drag Interactions (Smooth & Magnetic)
  // ==========================================

  private setupInteractions(): void {
    // Double click island to toggle between Island and Free mode (only when in idle/pill, never when expanded or clicking UI)
    this.islandController.el.addEventListener("dblclick", (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.closest(".slot-expanded") ||
        target.closest("button") ||
        target.closest("input") ||
        target.closest("select") ||
        target.closest("textarea") ||
        this.islandController.getState().startsWith("expanded")
      ) {
        return;
      }
      this.toggleMode();
    });

    // Single click on empty island while Mintu is outside recalls him immediately
    this.islandController.el.addEventListener("click", (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest(".slot-notification") || target.closest(".notif-btn")) {
        return;
      }
      if (this.petLocation !== "inIsland") {
        this.enterIslandDirectly();
      }
    });

    // Press Escape to recall Mintu back into the Island
    window.addEventListener("keydown", (e: KeyboardEvent) => {
      if (e.key === "Escape" && this.petLocation !== "inIsland") {
        this.enterIslandDirectly();
      }
    });

    const el = this.freePetRenderer.container;

    // Milestone 8: Playful hover reactions on free pet
    el.addEventListener("pointerenter", () => {
      if (this.petLocation === "free" && !this.isPointerDown) {
        const current = this.freeAnimController.getStateName();
        if (current === "idle" || current === "walk") {
          const reactions = ["curious", "happy", "talk"];
          const pick = reactions[Math.floor(Math.random() * reactions.length)];
          this.freeAnimController.setState(pick, 0.15);
        }
      }
    });

    el.addEventListener("pointerleave", () => {
      if (this.petLocation === "free" && !this.isPointerDown) {
        if (this.freeAnimController.getStateName() !== "dragged") {
          this.freeAnimController.setState("idle", 0.2);
        }
      }
    });

    // Pointer down: initiate free pet drag
    el.addEventListener("pointerdown", (e: PointerEvent) => {
      if (this.petLocation === "leaving" || this.petLocation === "entering") return;

      this.isPointerDown = true;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.pointerDownTime = performance.now();

      el.setPointerCapture(e.pointerId);
      el.classList.add("dragging");

      this.petLocation = "dragging";
      this.dragFollowX = this.freePhysics.x;
      this.dragFollowY = this.freePhysics.y;

      this.freePhysics.startDrag(e.clientX, e.clientY);
      this.freeAnimController.setState("dragged", 0.15);
      this.freeBehaviorScheduler.setEnabled(false);
    });

    // Pointer move: update drag with spring lag & check proximity
    window.addEventListener("pointermove", (e: PointerEvent) => {
      const nowSec = performance.now() / 1000;
      const dtSec = Math.max(0.001, nowSec - this.lastTimeSec);

      this.islandBehaviorScheduler.notifyUserActivity();
      this.freeBehaviorScheduler.notifyUserActivity();

      if (this.isPointerDown && (this.petLocation === "dragging" || this.petLocation === "approaching")) {
        this.freePhysics.updateDrag(e.clientX, e.clientY, dtSec);
        this.freeAnimController.dragVelocityX = this.freePhysics.vx;
        this.freeAnimController.dragVelocityY = this.freePhysics.vy;

        // Check proximity zone around Dynamic Island dock (120-130 px)
        const dock = this.getIslandDockPos();
        const dist = Math.hypot(e.clientX - dock.x, e.clientY - dock.y);

        if (dist < 130) {
          if (this.petLocation !== "approaching") {
            this.petLocation = "approaching";
            this.islandController.setDockingReady(true);
            this.freeAnimController.setState("curious", 0.1);
          }
        } else {
          if (this.petLocation === "approaching") {
            this.petLocation = "dragging";
            this.islandController.setDockingReady(false);
            this.freeAnimController.setState("dragged", 0.1);
          }
        }
      } else if (this.petLocation === "inIsland") {
        // Island cursor tracking
        const b = this.islandController.el.getBoundingClientRect();
        const centerX = b.left + b.width / 2;
        const centerY = b.top + b.height / 2;
        const dx = e.clientX - centerX;
        const dy = e.clientY - centerY;
        this.islandAnimController.lookAt(dx / Math.max(1, b.width / 2), dy / Math.max(1, b.height / 2));
      } else if (this.petLocation === "free") {
        // Free pet cursor tracking
        const dx = e.clientX - this.freePhysics.x;
        const dy = e.clientY - this.freePhysics.y;
        this.freeAnimController.lookAt(dx / 120, dy / 120);
      }
    });

    // Pointer up: release with suction into island or fling momentum
    el.addEventListener("pointerup", (e: PointerEvent) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      el.releasePointerCapture(e.pointerId);
      el.classList.remove("dragging");

      const fling = this.freePhysics.endDrag();
      this.freeBehaviorScheduler.setEnabled(true);

      const dock = this.getIslandDockPos();
      const dist = Math.hypot(e.clientX - dock.x, e.clientY - dock.y);
      const isFlickTowardIsland = fling.vy < -400 && dist < 320;

      // Magnetic Docking into Island
      if (this.petLocation === "approaching" || dist < 130 || isFlickTowardIsland) {
        this.enterIslandDirectly();
        return;
      }

      // Quick click gives a cute playful pet reaction & XP (no AI chat!)
      const clickDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      const clickDur = performance.now() - this.pointerDownTime;
      if (clickDist < 8 && clickDur < 300) {
        this.petLocation = "free";
        this.freeAnimController.setState("happy", 0.15);
        soundEngine.playCuteChirp("happy");
        xpManager.addXP(5, "Petted Mintu on desktop");
        const lines = i18n.t().petHub.petClickLines;
        this.speechBubble.say(lines[Math.floor(Math.random() * lines.length)], 3200);
        this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
        return;
      }

      // Normal release: fall with gravity
      this.petLocation = "free";
    });

    // Speech bubble click dismisses bubble cleanly
    this.speechBubble.el.addEventListener("click", () => {
      this.speechBubble.hide();
    });

    // Double-click on free pet jumps back to Island
    el.addEventListener("dblclick", () => {
      this.enterIslandDirectly();
    });

    // Resize handler to update ground
    window.addEventListener("resize", () => {
      this.freePhysics.setGroundY(this.computeGroundY());
    });
  }

  public toggleMode(): void {
    if (this.petLocation === "leaving" || this.petLocation === "entering") return;
    if (this.petLocation === "inIsland") {
      this.leaveIsland();
    } else {
      this.enterIslandDirectly();
    }
  }

  private setupBridge(): void {
    appBridge.listenToEvent<string>("mode-changed", (mode) => {
      if (mode === "free" && this.petLocation === "inIsland") {
        this.leaveIsland();
      } else if (mode === "island" && this.petLocation !== "inIsland") {
        this.enterIslandDirectly();
      }
    });

    appBridge.listenToEvent<string>("request-mode", (mode) => {
      this.setMode(mode === "free" ? "free" : "island");
    });

    appBridge.listenToEvent<string>("hotkey-triggered", (action) => {
      if (action === "toggle-mode") {
        this.toggleMode();
      } else if (action === "toggle-debug") {
        this.debugPanel.toggle();
      } else if (action === "quick-launcher") {
        quickLauncher.toggle();
      } else if (action === "minigame") {
        flappyMintu.open();
      }
    });

    if (typeof window !== "undefined") {
      (window as any).__mintu_typingTracker = typingStreakTracker;
      (window as any).__mintu_flappy = flappyMintu;
    }

    eventBus.on("app:toggle-mode", () => {
      this.toggleMode();
    });

    eventBus.on("pet:action", (act) => {
      if (act.type === "state" && typeof act.payload === "string") {
        if (this.petLocation === "inIsland") {
          this.islandAnimController.setState(act.payload);
        } else {
          this.freeAnimController.setState(act.payload);
        }
      }
    });

    eventBus.on("island:notification-appeared", (data) => {
      this.islandBehaviorScheduler.onNotificationAppeared(data.isFocusMode);
      this.freeBehaviorScheduler.onNotificationAppeared(data.isFocusMode);
    });

    eventBus.on("island:notification-dismissed", () => {
      this.islandBehaviorScheduler.onNotificationDismissed();
      this.freeBehaviorScheduler.onNotificationDismissed();
    });

    appBridge.listenToEvent<string>("pet-say", (text) => {
      this.speechBubble.say(text, 4500);
      this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
    });

    // Window walking: listen for visible walkable windows from Rust tracker
    appBridge.listenToEvent<any[]>("walkable-windows-updated", (windows) => {
      if (Array.isArray(windows)) {
        this.freePhysics.setPlatforms(windows);
      }
    });

    const savedWalk = localStorage.getItem("mintu_walk_windows");
    this.freePhysics.setWalkOnWindows(savedWalk !== "off");

    const savedIgnore = localStorage.getItem("mintu_window_ignore_list");
    if (savedIgnore) {
      const list = savedIgnore.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      appBridge.setWindowIgnoreList(list);
    }

    eventBus.on("settings:walk-windows-changed", (val: any) => {
      this.freePhysics.setWalkOnWindows(Boolean(val));
    });

    eventBus.on("settings:window-ignore-list-changed", (list: any) => {
      if (Array.isArray(list)) {
        appBridge.setWindowIgnoreList(list);
      }
    });

    // Milestone 8: Sync accessory changes live across both renderers
    eventBus.on("pet:accessory-changed", (acc: any) => {
      this.islandAnimController.setAccessory(acc);
      this.freeAnimController.setAccessory(acc);
    });

    // Ambient focus sound headphones sync
    eventBus.on("pet:ambient-headphones", (active: boolean) => {
      const targetAcc = active ? "headphones" : xpManager.getEquippedAccessory();
      this.islandAnimController.setAccessory(targetAcc as any);
      this.freeAnimController.setAccessory(targetAcc as any);
    });

    // Keep Mintu dancing continuously for the entire duration of active music
    eventBus.on("music:ambient-update", (media: any) => {
      const playing = Boolean(media && media.is_playing);
      this.islandBehaviorScheduler.setMusicPlaying(playing);
      this.freeBehaviorScheduler.setMusicPlaying(playing);
    });

    // Chase Cursor mini-game toggle
    eventBus.on("pet:toggle-chase-cursor", (enable: boolean) => {
      this.setChaseCursor(Boolean(enable));
    });

    // Drop Falling Star toy on desktop
    eventBus.on("pet:drop-star", () => {
      this.spawnFallingStar();
    });

    // Bouncing Ball, Paper Plane & Toss Snack Desktop Toys
    eventBus.on("pet:throw-ball", () => {
      this.spawnBouncingBall();
    });
    eventBus.on("pet:toss-snack", () => {
      this.spawnTossSnack();
    });
    eventBus.on("pet:throw-plane", () => {
      this.spawnPaperPlane();
    });

    // Window-Edge Perching command (#0)
    eventBus.on("pet:perch-window", () => {
      if (this.petLocation === "inIsland") {
        this.leaveIsland();
        window.setTimeout(() => {
          if (this.freePhysics.hopOntoTopWindow(true)) {
            this.freeAnimController.setState("curious", 0.12);
          }
        }, 120);
      } else if (this.freePhysics.hopOntoTopWindow(true)) {
        this.freeAnimController.setState("curious", 0.12);
        soundEngine.playCuteChirp("happy");
      }
    });

    // Custom PNG Skin & 2nd Mini Buddy Sync (#8)
    eventBus.on("pet:custom-skin-changed", (dataUrl: string | null) => {
      this.islandPetRenderer.setCustomSkin(dataUrl);
      this.freePetRenderer.setCustomSkin(dataUrl);
    });
    eventBus.on("pet:buddy-changed", (buddy: MiniBuddyType) => {
      this.freeMiniBuddy.setType(buddy);
      this.islandMiniBuddy.setType(buddy);
    });

    // Subtle Top-Edge Glow (#15)
    eventBus.on("settings:edge-glow-changed", (enabled: boolean) => {
      this.topEdgeGlow.setEnabled(Boolean(enabled));
    });
    eventBus.on("top-glow", (p: { tone?: "mint" | "amber" | "sky" | "alert"; ms?: number }) => {
      this.topEdgeGlow.pulse(p?.tone || "mint", p?.ms || 2200);
    });

    // Contextual Reactions: Weather (#1), Study Buddy (#3), Mic Guard (#10), Battery/Charger (#12), Chrome (#7)
    eventBus.on("weather:updated", (snap: WeatherSnapshot | null) => {
      this.currentWeatherSnap = snap;
      this.resolveAndApplyContextualAccessory();
    });
    eventBus.on("timer:study-buddy", (active: boolean) => {
      this.studyBuddyActive = Boolean(active);
      this.resolveAndApplyContextualAccessory();
    });
    eventBus.on("pet:study-complete", () => {
      this.setTransientAccessory("sparkles", 3500);
      if (this.petLocation === "free") {
        this.freeAnimController.setState("happy", 0.15);
        if (this.freePhysics.isGrounded) {
          this.freePhysics.vy = -320;
          this.freePhysics.isGrounded = false;
        }
      }
      soundEngine.playChime();
    });
    eventBus.on("privacy:state-changed", (priv: { mic_active: boolean; cam_active: boolean }) => {
      const wasMic = this.micActive;
      this.micActive = Boolean(priv?.mic_active);
      if (!wasMic && this.micActive) {
        this.topEdgeGlow.pulse("amber", 2400);
        if (this.petLocation === "free") {
          this.speechBubble.say(i18n.t().petHub.micGuardShhh, 3400);
          this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
        }
      }
      this.resolveAndApplyContextualAccessory();
    });
    eventBus.on("power:state-changed", (st: { is_battery: boolean; battery_percent: number; is_charging: boolean }) => {
      if (!st) return;
      const pluggedNow = this.lastChargingState === false && st.is_charging;
      this.lastChargingState = st.is_charging;
      this.batteryLowActive = st.is_battery && !st.is_charging && st.battery_percent <= 20;
      if (pluggedNow) {
        this.setTransientAccessory("sparkles", 3200);
        this.topEdgeGlow.pulse("mint", 2400);
        soundEngine.playCuteChirp("level-up");
        if (this.petLocation === "free") {
          this.speechBubble.say(i18n.t().petHub.chargerPluggedMsg, 3200);
          this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
        }
      } else if (this.batteryLowActive && Date.now() - this.lastLowBatNotifyAt > 10 * 60 * 1000) {
        this.lastLowBatNotifyAt = Date.now();
        this.topEdgeGlow.pulse("alert", 2600);
        if (this.petLocation === "free") {
          this.speechBubble.say(i18n.t().petHub.batteryLowMsg, 3800);
          this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
        }
      }
      this.resolveAndApplyContextualAccessory();
    });
    eventBus.on("chrome:ext-event", (ev: { type: string; count?: number; playing?: boolean }) => {
      if (!ev) return;
      if (ev.type === "tabs" && (ev.count || 0) >= 12 && Date.now() - this.lastTabQuipAt > 3 * 60 * 1000) {
        this.lastTabQuipAt = Date.now();
        if (this.petLocation === "inIsland") {
          this.islandAnimController.setState("curious", 0.15);
        } else {
          this.freeAnimController.setState("curious", 0.15);
          this.speechBubble.say(`${ev.count} tab!`, 2800);
          this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
        }
      } else if (ev.type === "link") {
        this.setTransientAccessory("sparkles", 2400);
      }
    });

    // Real WASAPI Beat sync to Pet dance
    eventBus.on("audio:beat-level", ({ peak, bass }) => {
      const lvl = Math.max(peak || 0, bass || 0);
      this.islandAnimController.audioBeatLevel = lvl;
      this.freeAnimController.audioBeatLevel = lvl;
    });

    // Global Desktop Cursor Eye Tracking (~9Hz, low CPU)
    window.setInterval(async () => {
      if (this.isPointerDown || this.isFullscreenActive) return;
      const pos = await appBridge.getCursorPos();
      if (!pos) return;
      if (this.petLocation === "inIsland") {
        const b = this.islandController.el.getBoundingClientRect();
        const cx = b.left + 26;
        const cy = b.top + b.height / 2;
        this.islandAnimController.lookAt((pos[0] - cx) / 260, (pos[1] - cy) / 200);
      } else if (this.petLocation === "free") {
        this.freeAnimController.lookAt((pos[0] - this.freePhysics.x) / 260, (pos[1] - this.freePhysics.y) / 220);
      }
    }, 110);

    // Active Window Context Reactions (Coding Glasses, Cinema Popcorn, Window Perch)
    window.setInterval(async () => {
      if (this.isFullscreenActive) return;
      const winInfo = await appBridge.getActiveWindowInfo();
      if (!winInfo) return;
      const proc = (winInfo.process_name || "").toLowerCase();
      const title = (winInfo.title || "").toLowerCase();

      let contextAcc: string | null = null;
      if (
        proc.includes("code") ||
        proc.includes("devenv") ||
        proc.includes("cursor") ||
        proc.includes("pycharm") ||
        proc.includes("idea64") ||
        proc.includes("webstorm")
      ) {
        contextAcc = "glasses";
      } else if (
        title.includes("youtube") ||
        title.includes("netflix") ||
        title.includes("twitch") ||
        proc.includes("vlc") ||
        proc.includes("potplayer")
      ) {
        contextAcc = "popcorn";
      }

      if (contextAcc !== this.lastContextAccessory) {
        this.lastContextAccessory = contextAcc;
        this.resolveAndApplyContextualAccessory();
      }

      // Auto-perch onto open app window occasionally in Free mode if walkOnWindows is active
      if (
        this.petLocation === "free" &&
        this.freePhysics.walkOnWindows &&
        this.freePhysics.isGrounded &&
        !this.freePhysics.attachedPlatform &&
        !this.isChasingCursor &&
        !this.ballPos &&
        !this.snackPos &&
        !this.planePos &&
        Math.random() < 0.32
      ) {
        if (this.freePhysics.hopOntoTopWindow(true)) {
          this.freeAnimController.setState("happy", 0.15);
        }
      }
    }, 2200);

    // Real PC Typing reaction (OS-aware mini laptop & keyboard typing)
    appBridge.listenToEvent("typing-pulse", () => {
      // Pet types in place: inside the Dynamic Island bar if docked, or on desktop if free
      this.freeBehaviorScheduler.onTypingPulse();
      this.islandBehaviorScheduler.onTypingPulse();
    });

    // Smart Fullscreen Auto-Hide (games / fullscreen videos)
    this.fullscreenAutoHide = localStorage.getItem("mintu_fullscreen_autohide") !== "off";
    const applyFullscreenVisibility = () => {
      const hide = this.fullscreenAutoHide && this.isFullscreenActive;
      document.body.classList.toggle("fullscreen-hidden", hide);
    };
    appBridge.listenToEvent<boolean>("fullscreen-changed", (fs) => {
      this.isFullscreenActive = Boolean(fs);
      applyFullscreenVisibility();
    });
    eventBus.on("settings:fullscreen-autohide-changed", (enabled: boolean) => {
      this.fullscreenAutoHide = Boolean(enabled);
      applyFullscreenVisibility();
    });

    // Pet say event from Pet Hub (Daily tips, Cookie/Tea messages)
    eventBus.on("pet:say", (data: { text?: string }) => {
      if (!data?.text) return;
      if (this.petLocation !== "inIsland") {
        this.speechBubble.say(data.text, 4000);
        this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
      }
    });
  }

  private setChaseCursor(enable: boolean): void {
    if (this.isChasingCursor === enable) return;
    this.isChasingCursor = enable;
    eventBus.emit("pet:chase-state-changed", enable);

    if (this.chasePollTimer) {
      clearInterval(this.chasePollTimer);
      this.chasePollTimer = null;
    }

    if (enable) {
      if (this.petLocation === "inIsland") {
        this.leaveIsland();
      }
      this.freeBehaviorScheduler.setEnabled(false);
      soundEngine.playCuteChirp("happy");
      this.speechBubble.say(i18n.t().petHub.chaseStartedMsg, 3000);
      this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);

      if (!this.laserDotEl) {
        this.laserDotEl = document.createElement("div");
        this.laserDotEl.id = "mintu-laser-dot";
        this.laserDotEl.style.position = "fixed";
        this.laserDotEl.style.width = "14px";
        this.laserDotEl.style.height = "14px";
        this.laserDotEl.style.borderRadius = "50%";
        this.laserDotEl.style.backgroundColor = "#ef4444";
        this.laserDotEl.style.boxShadow = "0 0 10px #ef4444, 0 0 22px #dc2626, 0 0 35px #b91c1c";
        this.laserDotEl.style.pointerEvents = "none";
        this.laserDotEl.style.zIndex = "99998";
        this.laserDotEl.style.transform = "translate(-50%, -50%)";
        document.body.appendChild(this.laserDotEl);
      }
      this.laserDotEl.style.display = "block";

      this.chasePollTimer = window.setInterval(async () => {
        if (!this.isChasingCursor || this.petLocation !== "free") return;
        const pos = await appBridge.getCursorPos();
        if (pos) {
          this.chaseTargetPos = { x: pos[0], y: pos[1] };
          if (this.laserDotEl) {
            this.laserDotEl.style.left = `${pos[0]}px`;
            this.laserDotEl.style.top = `${pos[1]}px`;
          }
        }
      }, 50);
    } else {
      if (this.laserDotEl) {
        this.laserDotEl.style.display = "none";
      }
      this.chaseTargetPos = null;
      this.freeBehaviorScheduler.setEnabled(true);
      if (this.petLocation === "free") {
        this.freeAnimController.setState("idle", 0.2);
      }
    }
  }

  private spawnFallingStar(): void {
    if (this.petLocation === "inIsland") {
      this.leaveIsland();
    }
    this.clearFallingStar();
    const freeViewport = document.getElementById("free-viewport");
    if (!freeViewport) return;

    const star = document.createElement("div");
    star.className = "mintu-falling-star";
    star.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    freeViewport.appendChild(star);

    const startX = Math.max(120, Math.min(window.innerWidth - 120, Math.random() * (window.innerWidth - 240) + 120));
    this.starEl = star;
    this.starPos = { x: startX, y: 70, vy: 115, phase: Math.random() * 6.28 };
    soundEngine.playCuteChirp("click");
  }

  private clearFallingStar(): void {
    if (this.starEl) {
      this.starEl.remove();
      this.starEl = null;
    }
    this.starPos = null;
  }

  private clearPhysicsToys(): void {
    if (this.ballEl) {
      this.ballEl.remove();
      this.ballEl = null;
    }
    this.ballPos = null;
    if (this.snackEl) {
      this.snackEl.remove();
      this.snackEl = null;
    }
    this.snackPos = null;
    if (this.planeEl) {
      this.planeEl.remove();
      this.planeEl = null;
    }
    this.planePos = null;
  }

  private setTransientAccessory(acc: string, durationMs: number): void {
    this.transientAccessoryOverride = { acc, until: Date.now() + durationMs };
    this.resolveAndApplyContextualAccessory();
    window.setTimeout(() => {
      if (this.transientAccessoryOverride && Date.now() >= this.transientAccessoryOverride.until) {
        this.transientAccessoryOverride = null;
        this.resolveAndApplyContextualAccessory();
      }
    }, durationMs + 40);
  }

  private resolveAndApplyContextualAccessory(): void {
    let targetAcc = "none";
    const equipped = xpManager.getEquippedAccessory();
    if (this.transientAccessoryOverride && Date.now() < this.transientAccessoryOverride.until) {
      targetAcc = this.transientAccessoryOverride.acc;
    } else if (this.micActive) {
      targetAcc = "shhh";
    } else if (this.batteryLowActive) {
      targetAcc = "battery_low";
    } else if (this.studyBuddyActive) {
      targetAcc = "study_buddy";
    } else if (equipped && equipped !== "none") {
      targetAcc = equipped;
    } else if (this.lastContextAccessory) {
      targetAcc = this.lastContextAccessory;
    } else if (this.currentWeatherSnap) {
      const c = this.currentWeatherSnap.condition;
      if (c === "rain" || c === "storm") targetAcc = "umbrella";
      else if (c === "snow" || this.currentWeatherSnap.tempC <= 6) targetAcc = "scarf";
    }
    if (targetAcc === "none") {
      const hr = new Date().getHours();
      if (hr >= 22 || hr < 6) targetAcc = "nightcap";
    }

    this.islandAnimController.setAccessory(targetAcc as any);
    this.freeAnimController.setAccessory(targetAcc as any);
  }

  private spawnPaperPlane(): void {
    if (this.petLocation === "inIsland") {
      this.leaveIsland();
    }
    this.clearFallingStar();
    this.clearPhysicsToys();
    const freeViewport = document.getElementById("free-viewport");
    if (!freeViewport) return;

    const plane = document.createElement("div");
    plane.className = "mintu-toy-plane";
    plane.innerHTML = `<svg width="30" height="24" viewBox="0 0 24 24" fill="#34d399" stroke="#ecfdf5" stroke-width="1.4" stroke-linejoin="round"><polygon points="2 12 22 3 15 21 11 14 2 12"></polygon></svg>`;
    freeViewport.appendChild(plane);

    const dir = Math.random() > 0.5 ? 1 : -1;
    const startX = dir > 0 ? 60 : window.innerWidth - 90;
    this.planeEl = plane;
    this.planePos = {
      x: startX,
      y: Math.max(95, window.innerHeight * 0.32),
      vx: dir * 245,
      vy: 26,
      phase: 0,
      expiresAt: performance.now() / 1000 + 18,
    };
    soundEngine.playCuteChirp("happy");
    this.speechBubble.say("Təyyarəni tut!", 2200);
    this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
  }

  private spawnBouncingBall(): void {
    if (this.petLocation === "inIsland") {
      this.leaveIsland();
    }
    this.clearFallingStar();
    this.clearPhysicsToys();
    const freeViewport = document.getElementById("free-viewport");
    if (!freeViewport) return;

    const isGold = xpManager.isShopItemUnlocked("toy_golden_ball");
    const ball = document.createElement("div");
    ball.className = `mintu-toy-ball ${isGold ? "gold" : ""}`;
    freeViewport.appendChild(ball);

    const startX = Math.max(100, Math.min(window.innerWidth - 100, window.innerWidth * 0.5 + (Math.random() - 0.5) * 280));
    this.ballEl = ball;
    this.ballPos = {
      x: startX,
      y: 85,
      vx: (Math.random() > 0.5 ? 1 : -1) * (240 + Math.random() * 140),
      vy: -120,
      rot: 0,
      expiresAt: performance.now() / 1000 + 20,
    };
    soundEngine.playCuteChirp("happy");
    this.speechBubble.say("Topu tut!", 2200);
    this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
  }

  private spawnTossSnack(): void {
    if (this.petLocation === "inIsland") {
      this.leaveIsland();
    }
    this.clearFallingStar();
    this.clearPhysicsToys();
    const freeViewport = document.getElementById("free-viewport");
    if (!freeViewport) return;

    const snack = document.createElement("div");
    snack.className = "mintu-toy-snack";
    snack.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="#d97706" stroke="#fef3c7" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.3" fill="#451a03"/><circle cx="14.5" cy="9.5" r="1.2" fill="#451a03"/><circle cx="11.5" cy="14.5" r="1.4" fill="#451a03"/></svg>`;
    freeViewport.appendChild(snack);

    const startX = Math.max(120, Math.min(window.innerWidth - 120, this.freePhysics.x + (Math.random() > 0.5 ? 190 : -190)));
    this.snackEl = snack;
    this.snackPos = {
      x: startX,
      y: Math.max(90, this.freePhysics.y - 260),
      vx: (this.freePhysics.x - startX) * 0.45,
      vy: -260,
    };
    soundEngine.playCuteChirp("click");
  }

  async setMode(mode: "island" | "free"): Promise<void> {
    if (mode === "free" && this.petLocation === "inIsland") {
      this.leaveIsland();
    } else if (mode === "island" && this.petLocation !== "inIsland") {
      this.enterIslandDirectly();
    }
  }

  private exposePublicApi(): void {
    (window as any).mintu = {
      pet: {
        setState: (name: string) => {
          if (this.petLocation === "inIsland") {
            this.islandAnimController.setState(name);
          } else {
            this.freeAnimController.setState(name);
          }
        },
        getState: () => {
          return this.petLocation === "inIsland"
            ? this.islandAnimController.getStateName()
            : this.freeAnimController.getStateName();
        },
        say: (text: string) => {
          this.speechBubble.say(text);
          this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
        },
        react: (emotion: string) => {
          if (this.petLocation === "inIsland") {
            this.islandAnimController.react(emotion);
          } else {
            this.freeAnimController.react(emotion);
          }
        },
        lookAt: (x: number, y: number) => {
          if (this.petLocation === "inIsland") {
            this.islandAnimController.lookAt(x, y);
          } else {
            this.freeAnimController.lookAt(x, y);
          }
        },
        setAccessory: (name: any) => {
          this.islandAnimController.setAccessory(name);
          this.freeAnimController.setAccessory(name);
        },
        getLocation: () => this.petLocation,
      },
      island: {
        setState: (name: string) => this.islandController.setState(name),
        getState: () => this.islandController.getState(),
        notify: (payload: any) => this.islandController.notify(payload),
        setContent: (slot: string) => this.islandController.setState(slot),
      },
      app: {
        setMode: (mode: "island" | "free") => this.setMode(mode),
        getMode: () => this.currentMode,
        loadSkin: (json: any) => skinLoader.loadFromJson(json),
      },
    };
  }

  // ==========================================
  // Main Animation Loop (60+ fps display rate)
  // ==========================================

  private animationLoop(nowSec: number): void {
    if (!this.isRunning) return;

    const dtSec = Math.min(0.05, Math.max(0.001, nowSec - this.lastTimeSec));
    this.lastTimeSec = nowSec;

    // Record frame time for developer panel meter
    this.debugPanel.recordFrame(dtSec);

    // 1. Update island liquid spring morphing
    this.islandController.update(dtSec);

    if (this.petLocation !== "free") {
      this.freeMiniBuddy.update(dtSec, nowSec, this.freePhysics.x, this.freePhysics.y, false);
    }

    const freePetEl = this.freePetRenderer.container;

    // 2. State Machine Rendering Dispatch
    if (this.petLocation === "inIsland") {
      this.islandBehaviorScheduler.update();
      const pose = this.islandAnimController.update(nowSec, dtSec);
      this.islandPetRenderer.render(pose);
    } else if (this.petLocation === "leaving") {
      this.freePhysics.update(dtSec);
      freePetEl.style.transform = `translate3d(${this.freePhysics.x.toFixed(1)}px, ${this.freePhysics.y.toFixed(1)}px, 0)`;

      const pose = this.freeAnimController.update(nowSec, dtSec);
      this.freePetRenderer.render(pose);

      if (this.freePhysics.isGrounded) {
        this.petLocation = "free";
      }
    } else if (this.petLocation === "free") {
      if (this.starPos && this.starEl) {
        // Animate glowing star drifting gently down
        this.starPos.y += this.starPos.vy * dtSec;
        this.starPos.phase += dtSec * 3.2;
        const swayX = this.starPos.x + Math.sin(this.starPos.phase) * 24;
        this.starEl.style.transform = `translate3d(${swayX.toFixed(1)}px, ${this.starPos.y.toFixed(1)}px, 0) rotate(${(this.starPos.phase * 35).toFixed(0)}deg)`;

        // Mintu sprints toward the falling star and hops to catch it!
        const sdx = swayX - this.freePhysics.x;
        const sdy = this.starPos.y - this.freePhysics.y;
        this.freeAnimController.lookAt(sdx / 120, sdy / 120);

        if (Math.abs(sdx) > 36) {
          this.freePhysics.walkDirection = sdx >= 0 ? 1 : -1;
          this.freePhysics.vx = this.freePhysics.walkDirection * 210;
          if (this.freeAnimController.getStateName() !== "walk") {
            this.freeAnimController.setState("walk", 0.1);
          }
        } else {
          this.freePhysics.vx = 0;
          if (sdy < -30 && sdy > -180 && this.freePhysics.isGrounded) {
            this.freePhysics.vy = -480;
            this.freePhysics.isGrounded = false;
          }
        }

        const catchDist = Math.hypot(sdx, sdy);
        if (catchDist < 58 || this.starPos.y >= this.freePhysics.y + 45) {
          this.clearFallingStar();
          const total = wellnessManager.recordStarCaught();
          xpManager.addXP(10, "Caught falling star");
          dailyRecapManager.recordXP(10);
          eventBus.emit("pet:star-caught", { total });
          soundEngine.playCuteChirp("level-up");
          this.freeAnimController.setState("happy", 0.1);
          if (this.freePhysics.isGrounded) {
            this.freePhysics.vy = -340;
            this.freePhysics.isGrounded = false;
          }
          this.speechBubble.say(`+10 XP! (${total})`, 2600);
          this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
        }
      } else if (this.ballPos && this.ballEl) {
        if (nowSec >= this.ballPos.expiresAt) {
          this.clearPhysicsToys();
        } else {
          const groundBallY = window.innerHeight - 46;
          this.ballPos.vy += 1450 * dtSec;
          this.ballPos.x += this.ballPos.vx * dtSec;
          this.ballPos.y += this.ballPos.vy * dtSec;
          this.ballPos.rot += this.ballPos.vx * dtSec * 1.4;

          if (this.ballPos.x < 24) {
            this.ballPos.x = 24;
            this.ballPos.vx = Math.abs(this.ballPos.vx) * 0.92;
          } else if (this.ballPos.x > window.innerWidth - 34) {
            this.ballPos.x = window.innerWidth - 34;
            this.ballPos.vx = -Math.abs(this.ballPos.vx) * 0.92;
          }
          if (this.ballPos.y >= groundBallY) {
            this.ballPos.y = groundBallY;
            this.ballPos.vy = -Math.max(240, Math.abs(this.ballPos.vy) * 0.84);
            this.ballPos.vx *= 0.96;
          }
          this.ballEl.style.transform = `translate3d(${this.ballPos.x.toFixed(1)}px, ${this.ballPos.y.toFixed(1)}px, 0) rotate(${this.ballPos.rot.toFixed(0)}deg)`;

          // Mintu sprints after ball & kicks it up!
          const bdx = this.ballPos.x - (this.freePhysics.x + 60);
          const bdy = this.ballPos.y - (this.freePhysics.y + 60);
          this.freeAnimController.lookAt(bdx / 120, bdy / 120);
          if (Math.abs(bdx) > 34) {
            this.freePhysics.walkDirection = bdx >= 0 ? 1 : -1;
            this.freePhysics.vx = this.freePhysics.walkDirection * 240;
            if (this.freeAnimController.getStateName() !== "walk") {
              this.freeAnimController.setState("walk", 0.1);
            }
          } else {
            this.freePhysics.vx = 0;
          }
          if (Math.hypot(bdx, bdy) < 62) {
            this.ballPos.vy = -660;
            this.ballPos.vx = (this.freePhysics.walkDirection || 1) * (280 + Math.random() * 140);
            soundEngine.playCuteChirp("happy");
            this.freeAnimController.setState("happy", 0.1);
            xpManager.addXP(3, "Topa zərbə");
            xpManager.advanceQuest("quest_play", 1);
          }
        }
      } else if (this.snackPos && this.snackEl) {
        const groundSnackY = window.innerHeight - 52;
        this.snackPos.vy += 1200 * dtSec;
        this.snackPos.x = Math.max(30, Math.min(window.innerWidth - 40, this.snackPos.x + this.snackPos.vx * dtSec));
        this.snackPos.y = Math.min(groundSnackY, this.snackPos.y + this.snackPos.vy * dtSec);
        this.snackEl.style.transform = `translate3d(${this.snackPos.x.toFixed(1)}px, ${this.snackPos.y.toFixed(1)}px, 0)`;

        const fdx = this.snackPos.x - (this.freePhysics.x + 55);
        const fdy = this.snackPos.y - (this.freePhysics.y + 55);
        this.freeAnimController.lookAt(fdx / 120, fdy / 120);
        if (Math.abs(fdx) > 30) {
          this.freePhysics.walkDirection = fdx >= 0 ? 1 : -1;
          this.freePhysics.vx = this.freePhysics.walkDirection * 225;
          if (this.freeAnimController.getStateName() !== "walk") {
            this.freeAnimController.setState("walk", 0.1);
          }
        } else if (fdy < -30 && this.freePhysics.isGrounded) {
          this.freePhysics.vy = -440;
          this.freePhysics.isGrounded = false;
        }
        if (Math.hypot(fdx, fdy) < 58 || this.snackPos.y >= groundSnackY) {
          this.clearPhysicsToys();
          xpManager.addXP(8, "Havada peçenye tutdu");
          xpManager.advanceQuest("quest_play", 1);
          soundEngine.playCuteChirp("level-up");
          this.freeAnimController.setState("happy", 0.1);
          this.speechBubble.say("Nuş olsun! +8 XP", 2400);
          this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
        }
      } else if (this.planePos && this.planeEl) {
        if (nowSec >= this.planePos.expiresAt) {
          this.clearPhysicsToys();
        } else {
          this.planePos.phase += dtSec * 3.4;
          this.planePos.x += this.planePos.vx * dtSec;
          this.planePos.y = Math.min(
            window.innerHeight - 130,
            this.planePos.y + this.planePos.vy * dtSec + Math.sin(this.planePos.phase) * 42 * dtSec
          );
          if (this.planePos.x < 30) {
            this.planePos.x = 30;
            this.planePos.vx = Math.abs(this.planePos.vx);
          } else if (this.planePos.x > window.innerWidth - 60) {
            this.planePos.x = window.innerWidth - 60;
            this.planePos.vx = -Math.abs(this.planePos.vx);
          }
          const tiltDeg = (this.planePos.vx > 0 ? 1 : -1) * Math.sin(this.planePos.phase) * 14;
          const flipX = this.planePos.vx >= 0 ? 1 : -1;
          this.planeEl.style.transform = `translate3d(${this.planePos.x.toFixed(1)}px, ${this.planePos.y.toFixed(1)}px, 0) scaleX(${flipX}) rotate(${tiltDeg.toFixed(1)}deg)`;

          const pdx = this.planePos.x - (this.freePhysics.x + 56);
          const pdy = this.planePos.y - (this.freePhysics.y + 44);
          this.freeAnimController.lookAt(pdx / 120, pdy / 120);
          if (Math.abs(pdx) > 36) {
            this.freePhysics.walkDirection = pdx >= 0 ? 1 : -1;
            this.freePhysics.vx = this.freePhysics.walkDirection * 255;
            if (this.freeAnimController.getStateName() !== "walk") {
              this.freeAnimController.setState("walk", 0.1);
            }
          } else if (pdy < -36 && this.freePhysics.isGrounded) {
            this.freePhysics.vy = -520;
            this.freePhysics.isGrounded = false;
          }
          if (Math.hypot(pdx, pdy) < 62) {
            this.clearPhysicsToys();
            xpManager.addXP(10, "Kağız təyyarə tutdu");
            xpManager.addCoins(5);
            xpManager.advanceQuest("quest_play", 1);
            soundEngine.playCuteChirp("level-up");
            this.topEdgeGlow.pulse("mint", 1800);
            this.freeAnimController.setState("happy", 0.1);
            this.speechBubble.say("+10 XP! +5 Coin", 2400);
            this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
          }
        }
      } else if (this.isChasingCursor && this.chaseTargetPos) {
        const dx = this.chaseTargetPos.x - this.freePhysics.x;
        const dy = this.chaseTargetPos.y - this.freePhysics.y;
        this.freeAnimController.lookAt(dx / 120, dy / 120);

        if (nowSec < this.chaseCelebrateUntil) {
          this.freePhysics.vx = 0;
        } else if (Math.abs(dx) > 46) {
          this.freePhysics.walkDirection = dx >= 0 ? 1 : -1;
          this.freePhysics.vx = this.freePhysics.walkDirection * 185;
          if (this.freeAnimController.getStateName() !== "walk") {
            this.freeAnimController.setState("walk", 0.12);
          }
          // Playful little hop if cursor is high up
          if (dy < -110 && this.freePhysics.isGrounded && Math.random() < 0.03) {
            this.freePhysics.vy = -440;
            this.freePhysics.isGrounded = false;
          }
        } else {
          this.freePhysics.vx = 0;
          this.chaseCelebrateUntil = nowSec + 1.1;
          this.freeAnimController.setState("happy", 0.12);
          if (this.freePhysics.isGrounded) {
            this.freePhysics.vy = -300;
            this.freePhysics.isGrounded = false;
          }
          soundEngine.playCuteChirp("click");
        }
      } else {
        this.freeBehaviorScheduler.update();
        if (this.freeAnimController.getStateName() === "walk") {
          this.freePhysics.vx = this.freePhysics.walkDirection * 55;
        } else if (this.freePhysics.isGrounded) {
          this.freePhysics.vx = 0;
        }
      }
      this.freePhysics.update(dtSec);
      if (this.freePhysics.attachedPlatform && this.freePhysics.perchSitting && !this.isChasingCursor && !this.ballPos && !this.snackPos && !this.planePos) {
        if (this.freeAnimController.getStateName() !== "perch" && this.freeAnimController.getStateName() !== "typing") {
          this.freeAnimController.setState("perch", 0.2);
        }
      }
      const scaleX = this.freePhysics.walkDirection;
      freePetEl.style.transform = `translate3d(${this.freePhysics.x.toFixed(1)}px, ${this.freePhysics.y.toFixed(1)}px, 0) scaleX(${scaleX})`;

      this.freeMiniBuddy.update(dtSec, nowSec, this.freePhysics.x, this.freePhysics.y, true);

      const pose = this.freeAnimController.update(nowSec, dtSec);
      this.freePetRenderer.render(pose);

      // Keep speech bubble anchored to Mintu
      this.speechBubble.updatePosition(this.freePhysics.x, this.freePhysics.y);
    } else if (this.petLocation === "dragging" || this.petLocation === "approaching") {
      // Spring lag follower
      const springLag = 0.35;
      this.dragFollowX += (this.freePhysics.x - this.dragFollowX) * springLag;
      this.dragFollowY += (this.freePhysics.y - this.dragFollowY) * springLag;

      const scale = this.petLocation === "approaching" ? 0.75 : 1.0;
      freePetEl.style.transform = `translate3d(${this.dragFollowX.toFixed(1)}px, ${this.dragFollowY.toFixed(1)}px, 0) scale(${scale})`;

      const pose = this.freeAnimController.update(nowSec, dtSec);
      this.freePetRenderer.render(pose);
    } else if (this.petLocation === "entering") {
      const elapsed = nowSec - this.transitionStartTime;
      const t = Math.min(1.0, elapsed / this.transitionDuration);

      // Smooth easeInOutCubic suction curve into dock
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const dock = this.getIslandDockPos();
      const curX = this.transitionStartPos.x + (dock.x - this.transitionStartPos.x) * ease;
      const curY = this.transitionStartPos.y + (dock.y - this.transitionStartPos.y) * ease;
      const scale = this.transitionStartScale + (0.4 - this.transitionStartScale) * ease; // Scale down into pill size

      freePetEl.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) scale(${scale.toFixed(2)})`;

      const pose = this.freeAnimController.update(nowSec, dtSec);
      this.freePetRenderer.render(pose);

      if (t >= 1.0) {
        this.finishEnteringIsland();
      }
    }

    requestAnimationFrame((t) => this.animationLoop(t / 1000));
  }
}

// Bootstrap Mintu Unified Overlay App
window.addEventListener("DOMContentLoaded", () => {
  new MintuApp();
});
