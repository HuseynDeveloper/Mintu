/**
 * Mintu Mini-Game: Flappy Mintu (Milestone 8 - Item 7)
 * Retro canvas mini-game for Pomodoro breaks and relaxation.
 * Control Mintu through cloud/bone obstacles with Spacebar or Click.
 */

import { xpManager } from "../../gamification/XPManager.ts";

export class FlappyMintuGame {
  private overlay: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private animId: number | null = null;

  // Game state
  private isRunning = false;
  private isGameOver = false;
  private score = 0;
  private highScore = 0;

  // Mintu physics
  private mintuY = 200;
  private mintuVelocity = 0;
  private readonly gravity = 0.32;
  private readonly flapPower = -5.8;
  private mintuAngle = 0;

  // Obstacles
  private pipes: Array<{ x: number; topHeight: number; bottomY: number; passed: boolean }> = [];
  private pipeSpawnTimer = 0;
  private readonly pipeGap = 130;
  private readonly pipeSpeed = 2.4;

  // Floating background clouds
  private clouds: Array<{ x: number; y: number; speed: number; radius: number }> = [];

  constructor() {
    this.highScore = parseInt(localStorage.getItem("mintu_flappy_highscore") || "0", 10);
  }

  public open(): void {
    if (typeof document === "undefined") return;
    if (this.overlay) this.close();

    this.overlay = document.createElement("div");
    this.overlay.id = "mintu-flappy-overlay";
    this.overlay.style.cssText = `
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0, 0, 0, 0.75);
      backdrop-filter: blur(10px);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      z-index: 999999;
      font-family: system-ui, -apple-system, sans-serif;
    `;

    const container = document.createElement("div");
    container.style.cssText = `
      background: #111827;
      border: 1px solid rgba(32, 201, 151, 0.3);
      border-radius: 20px;
      overflow: hidden;
      box-shadow: 0 25px 50px rgba(0, 0, 0, 0.6), 0 0 20px rgba(32, 201, 151, 0.2);
      display: flex;
      flex-direction: column;
      align-items: center;
      width: 360px;
    `;

    const header = document.createElement("div");
    header.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
      padding: 12px 18px;
      background: #1f2937;
      color: #f3f4f6;
      box-sizing: border-box;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    `;
    header.innerHTML = `
      <div style="font-weight: 700; color: #20c997; font-size: 13px; letter-spacing: 0.5px;">FLAPPY MINTU (RELAX BREAK)</div>
      <button id="flappy-close-btn" style="background: none; border: none; color: #9ca3af; font-size: 18px; cursor: pointer; padding: 0 4px;">✕</button>
    `;

    this.canvas = document.createElement("canvas");
    this.canvas.width = 360;
    this.canvas.height = 460;
    this.canvas.style.cssText = "display: block; cursor: pointer;";
    this.ctx = this.canvas.getContext("2d");

    const footer = document.createElement("div");
    footer.style.cssText = `
      width: 100%;
      padding: 8px 12px;
      background: #1f2937;
      color: #9ca3af;
      font-size: 11px;
      text-align: center;
      box-sizing: border-box;
    `;
    footer.textContent = "Uçmaq üçün Boşluq (Space) və ya klikləyin. Çıxış: Esc";

    container.appendChild(header);
    container.appendChild(this.canvas);
    container.appendChild(footer);
    this.overlay.appendChild(container);
    document.body.appendChild(this.overlay);

    header.querySelector("#flappy-close-btn")?.addEventListener("click", () => this.close());
    this.overlay.addEventListener("click", (e) => {
      if (e.target === this.overlay) this.close();
    });

    // Inputs
    window.addEventListener("keydown", this.onKeyDown);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);

    this.initClouds();
    this.resetGame();
    this.loop();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "Space" || e.code === "ArrowUp") {
      e.preventDefault();
      this.flap();
    } else if (e.code === "Escape") {
      this.close();
    }
  };

  private onPointerDown = () => {
    this.flap();
  };

  private flap(): void {
    if (this.isGameOver) {
      this.resetGame();
      return;
    }
    if (!this.isRunning) {
      this.isRunning = true;
    }
    this.mintuVelocity = this.flapPower;
  }

  private initClouds(): void {
    this.clouds = [
      { x: 40, y: 80, speed: 0.6, radius: 24 },
      { x: 180, y: 140, speed: 0.4, radius: 18 },
      { x: 290, y: 60, speed: 0.8, radius: 28 },
    ];
  }

  private resetGame(): void {
    this.mintuY = 200;
    this.mintuVelocity = 0;
    this.mintuAngle = 0;
    this.score = 0;
    this.pipes = [];
    this.pipeSpawnTimer = 0;
    this.isRunning = false;
    this.isGameOver = false;
  }

  private loop = () => {
    this.update();
    this.draw();
    if (this.overlay) {
      this.animId = requestAnimationFrame(this.loop);
    }
  };

  private update(): void {
    // Update background clouds
    for (const c of this.clouds) {
      c.x -= c.speed;
      if (c.x < -40) c.x = 400;
    }

    if (!this.isRunning || this.isGameOver) return;

    // Physics
    this.mintuVelocity += this.gravity;
    this.mintuY += this.mintuVelocity;
    this.mintuAngle = Math.min(Math.PI / 4, Math.max(-Math.PI / 6, (this.mintuVelocity * 3.5 * Math.PI) / 180));

    // Collision with ground or ceiling
    if (this.mintuY > 430 || this.mintuY < 20) {
      this.triggerGameOver();
      return;
    }

    // Spawn pipes
    this.pipeSpawnTimer++;
    if (this.pipeSpawnTimer > 95) {
      this.pipeSpawnTimer = 0;
      const topHeight = Math.floor(Math.random() * 180) + 60;
      const bottomY = topHeight + this.pipeGap;
      this.pipes.push({ x: 360, topHeight, bottomY, passed: false });
    }

    // Move pipes and check collision
    const mintuRadius = 16;
    const mintuX = 80;

    for (let i = this.pipes.length - 1; i >= 0; i--) {
      const p = this.pipes[i];
      p.x -= this.pipeSpeed;

      // Check collision
      if (
        mintuX + mintuRadius > p.x &&
        mintuX - mintuRadius < p.x + 50 &&
        (this.mintuY - mintuRadius < p.topHeight || this.mintuY + mintuRadius > p.bottomY)
      ) {
        this.triggerGameOver();
        return;
      }

      // Check score
      if (!p.passed && p.x + 50 < mintuX) {
        p.passed = true;
        this.score++;
        if (this.score > this.highScore) {
          this.highScore = this.score;
          localStorage.setItem("mintu_flappy_highscore", String(this.highScore));
        }
      }

      // Remove off-screen pipes
      if (p.x < -60) {
        this.pipes.splice(i, 1);
      }
    }
  }

  private triggerGameOver(): void {
    this.isGameOver = true;
    this.isRunning = false;
    // Award break XP based on score
    const xpReward = Math.max(5, this.score * 2);
    xpManager.addXP(xpReward, "Flappy Mintu fasilə oyunu");
  }

  private draw(): void {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 460);
    skyGrad.addColorStop(0, "#0c1524");
    skyGrad.addColorStop(1, "#1e3a47");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 360, 460);

    // Draw clouds
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    for (const c of this.clouds) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      ctx.arc(c.x + c.radius * 0.7, c.y - 6, c.radius * 0.8, 0, Math.PI * 2);
      ctx.arc(c.x + c.radius * 1.3, c.y, c.radius * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw pipes (cute bone/pillar obstacles)
    for (const p of this.pipes) {
      // Top pipe
      const topGrad = ctx.createLinearGradient(p.x, 0, p.x + 50, 0);
      topGrad.addColorStop(0, "#10b981");
      topGrad.addColorStop(1, "#059669");
      ctx.fillStyle = topGrad;
      ctx.fillRect(p.x, 0, 50, p.topHeight);

      // Top pipe cap
      ctx.fillStyle = "#34d399";
      ctx.fillRect(p.x - 3, p.topHeight - 16, 56, 16);

      // Bottom pipe
      ctx.fillStyle = topGrad;
      ctx.fillRect(p.x, p.bottomY, 50, 460 - p.bottomY);

      // Bottom pipe cap
      ctx.fillStyle = "#34d399";
      ctx.fillRect(p.x - 3, p.bottomY, 56, 16);
    }

    // Ground line
    ctx.fillStyle = "#064e3b";
    ctx.fillRect(0, 440, 360, 20);
    ctx.fillStyle = "#10b981";
    ctx.fillRect(0, 440, 360, 3);

    // Draw Mintu Pet Character
    ctx.save();
    ctx.translate(80, this.mintuY);
    ctx.rotate(this.mintuAngle);

    // Cute Mintu Body
    ctx.fillStyle = "#a7f3d0";
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly
    ctx.fillStyle = "#ecfdf5";
    ctx.beginPath();
    ctx.ellipse(2, 3, 11, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Floppy Ear
    ctx.fillStyle = "#6ee7b7";
    ctx.beginPath();
    ctx.ellipse(-10, -8, 6, 11, -Math.PI / 6, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#064e3b";
    ctx.beginPath();
    ctx.arc(6, -3, 2.8, 0, Math.PI * 2);
    ctx.fill();
    // Eye shine
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(5.5, -4, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Rosy Blush Cheek
    ctx.fillStyle = "rgba(244, 63, 94, 0.4)";
    ctx.beginPath();
    ctx.arc(6, 4, 3, 0, Math.PI * 2);
    ctx.fill();

    // Tail
    ctx.strokeStyle = "#6ee7b7";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-16, 2);
    ctx.quadraticCurveTo(-22, -2, -20, -8);
    ctx.stroke();

    ctx.restore();

    // Score overlay
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(this.score), 180, 50);

    ctx.font = "12px sans-serif";
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.fillText(`Rekord: ${this.highScore}`, 180, 72);

    // Initial hint or Game Over prompt
    if (!this.isRunning && !this.isGameOver) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
      ctx.fillRect(40, 180, 280, 70);
      ctx.strokeStyle = "rgba(32, 201, 151, 0.5)";
      ctx.strokeRect(40, 180, 280, 70);

      ctx.fillStyle = "#20c997";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText("Başlamaq üçün Space basın", 180, 210);
      ctx.font = "12px sans-serif";
      ctx.fillStyle = "#d1d5db";
      ctx.fillText("Maneələrdən yayın və xal qazan!", 180, 234);
    }

    if (this.isGameOver) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
      ctx.fillRect(35, 170, 290, 110);
      ctx.strokeStyle = "#ef4444";
      ctx.strokeRect(35, 170, 290, 110);

      ctx.fillStyle = "#ef4444";
      ctx.font = "bold 20px sans-serif";
      ctx.fillText("Oyun Bitdi!", 180, 205);

      ctx.fillStyle = "#ffffff";
      ctx.font = "14px sans-serif";
      ctx.fillText(`Yekun Xal: ${this.score}  |  +${Math.max(5, this.score * 2)} XP`, 180, 235);

      ctx.fillStyle = "#20c997";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText("Yenidən oynamaq üçün Space basın", 180, 262);
    }
  }

  public close(): void {
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    window.removeEventListener("keydown", this.onKeyDown);
    if (this.canvas) {
      this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    }
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
  }
}

export const flappyMintu = new FlappyMintuGame();
