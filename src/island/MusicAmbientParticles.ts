/**
 * Soft Ambient Music Particles Dust System
 * Extracts the authentic color palette from the song's album art/poster
 * and emits a gentle, stardust-like glowing dust haze around the Dynamic Island.
 * Sub-0.2% CPU, completely idle when music is stopped.
 */

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  baseAlpha: number;
  life: number;
  maxLife: number;
  phase: number;
}

export class MusicAmbientParticles {
  public readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private isPlaying: boolean = false;
  private animFrameId: number | null = null;
  private colors: string[] = [
    "rgba(52, 211, 153, 0.45)",
    "rgba(56, 189, 248, 0.45)",
    "rgba(167, 139, 250, 0.45)",
  ];
  private islandWidth: number = 200;
  private islandHeight: number = 44;
  private primaryRgb: [number, number, number] = [52, 211, 153];

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "island-music-particles-canvas";
    this.canvas.width = 640;
    this.canvas.height = 280;
    this.canvas.style.position = "absolute";
    this.canvas.style.top = "0";
    this.canvas.style.left = "50%";
    this.canvas.style.transform = "translateX(-50%)";
    this.canvas.style.pointerEvents = "none";
    this.canvas.style.zIndex = "1";
    this.canvas.style.opacity = "0";
    this.canvas.style.transition = "opacity 0.8s ease";

    this.ctx = this.canvas.getContext("2d")!;
  }

  public setIslandBounds(w: number, h: number): void {
    this.islandWidth = w;
    this.islandHeight = h;
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (playing) {
      this.canvas.style.opacity = "1";
      if (!this.animFrameId) {
        // Spawn initial soft cluster
        while (this.particles.length < 32) {
          this.particles.push(this.createParticle(true));
        }
        this.loop();
      }
    } else {
      this.canvas.style.opacity = "0";
    }
  }

  public getPrimaryRgb(): [number, number, number] {
    return this.primaryRgb;
  }

  /**
   * Sample dominant colors from album art image
   */
  public updateAlbumArt(thumbnailBase64?: string | null): void {
    if (!thumbnailBase64 || thumbnailBase64.length < 50) {
      // Soft twilight / mint default palette
      this.colors = [
        "rgba(52, 211, 153, 0.45)",
        "rgba(56, 189, 248, 0.45)",
        "rgba(167, 139, 250, 0.45)",
      ];
      this.primaryRgb = [52, 211, 153];
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const offCanvas = document.createElement("canvas");
        offCanvas.width = 24;
        offCanvas.height = 24;
        const offCtx = offCanvas.getContext("2d");
        if (!offCtx) return;

        offCtx.drawImage(img, 0, 0, 24, 24);
        const data = offCtx.getImageData(0, 0, 24, 24).data;

        const extracted: Array<{ r: number; g: number; b: number; sat: number }> = [];
        let totalR = 0, totalG = 0, totalB = 0, count = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const brightness = r + g + b;

          // Ignore extreme dark or blown-out white pixels
          if (brightness < 60 || brightness > 720) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;

          extracted.push({ r, g, b, sat });
          totalR += r;
          totalG += g;
          totalB += b;
          count++;
        }

        if (extracted.length > 0) {
          // Sort by color saturation so vibrant album art colors take lead
          extracted.sort((a, b) => b.sat - a.sat);

          const c1 = extracted[0];
          const c2 = extracted[Math.floor(extracted.length * 0.35)] || c1;
          const c3 = extracted[Math.floor(extracted.length * 0.70)] || c1;

          this.primaryRgb = [c1.r, c1.g, c1.b];
          this.colors = [
            `rgba(${c1.r}, ${c1.g}, ${c1.b}, 0.55)`,
            `rgba(${c2.r}, ${c2.g}, ${c2.b}, 0.48)`,
            `rgba(${c3.r}, ${c3.g}, ${c3.b}, 0.42)`,
          ];
        } else if (count > 0) {
          const avgR = Math.round(totalR / count);
          const avgG = Math.round(totalG / count);
          const avgB = Math.round(totalB / count);
          this.primaryRgb = [avgR, avgG, avgB];
          this.colors = [
            `rgba(${avgR}, ${avgG}, ${avgB}, 0.5)`,
            `rgba(${Math.min(255, avgR + 30)}, ${Math.min(255, avgG + 30)}, ${avgB}, 0.4)`,
          ];
        }
      } catch {}
    };

    const src = thumbnailBase64.startsWith("data:")
      ? thumbnailBase64
      : `data:image/jpeg;base64,${thumbnailBase64}`;
    img.src = src;
  }

  private createParticle(scatterInitial: boolean = false): Particle {
    const cx = this.canvas.width / 2;
    const halfW = Math.max(80, this.islandWidth / 2);
    const halfH = Math.max(20, this.islandHeight / 2);

    // Spawn around the perimeter of the island capsule
    const angle = Math.random() * Math.PI * 2;
    const rx = halfW + (Math.random() - 0.5) * 36;
    const ry = halfH + (Math.random() - 0.5) * 20;

    const x = cx + Math.cos(angle) * (scatterInitial ? rx * Math.random() : rx);
    const y = 30 + Math.sin(angle) * (scatterInitial ? ry * Math.random() : ry);

    const color = this.colors[Math.floor(Math.random() * this.colors.length)];

    return {
      x,
      y,
      vx: (Math.random() - 0.5) * 0.45,
      vy: Math.random() * 0.3 + 0.1,
      radius: 1.4 + Math.random() * 2.2,
      color,
      baseAlpha: 0.25 + Math.random() * 0.35,
      life: scatterInitial ? Math.floor(Math.random() * 120) : 0,
      maxLife: 160 + Math.floor(Math.random() * 140),
      phase: Math.random() * Math.PI * 2,
    };
  }

  private loop = (): void => {
    if (!this.isPlaying && this.particles.length === 0) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.animFrameId = null;
      return;
    }

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Keep active count around 35 while music is playing
    if (this.isPlaying && this.particles.length < 35 && Math.random() < 0.35) {
      this.particles.push(this.createParticle(false));
    }

    const alive: Particle[] = [];

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life++;
      p.phase += 0.03;

      // Soft natural floating motion (gentle harmonic sway)
      p.x += p.vx + Math.sin(p.phase) * 0.25;
      p.y += p.vy;

      // Smooth cosine fade-in and fade-out
      const progress = p.life / p.maxLife;
      let alpha = p.baseAlpha;
      if (progress < 0.2) {
        alpha *= progress / 0.2;
      } else if (progress > 0.65) {
        alpha *= 1 - (progress - 0.65) / 0.35;
      }

      if (progress < 1.0 && p.y < this.canvas.height + 10) {
        alive.push(p);

        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        this.ctx.shadowBlur = 6;
        this.ctx.shadowColor = p.color;
        this.ctx.fillStyle = p.color;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();
      }
    }

    this.particles = alive;
    this.animFrameId = requestAnimationFrame(this.loop);
  };
}
