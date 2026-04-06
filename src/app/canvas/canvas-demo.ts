import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: number;
}

type ColorMode = 'rainbow' | 'fire' | 'ocean' | 'neon';
type DrawMode = 'particles' | 'pixels';

@Component({
  selector: 'app-canvas-demo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './canvas-demo.html',
  styleUrl: './canvas-demo.scss',
})
export class CanvasDemoComponent implements AfterViewInit, OnDestroy {
  @ViewChild('mainCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly isRunning = signal(true);
  readonly drawMode = signal<DrawMode>('particles');
  readonly colorMode = signal<ColorMode>('rainbow');
  readonly particleCount = signal(200);
  readonly speed = signal(1.0);
  readonly trailAlpha = signal(0.15);

  readonly colorModes: ColorMode[] = ['rainbow', 'fire', 'ocean', 'neon'];
  readonly drawModes: DrawMode[] = ['particles', 'pixels'];

  private ctx!: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private rafId = 0;
  private t = 0;
  private particles: Particle[] = [];
  private mouseX = 0.5;
  private mouseY = 0.5;
  private resizeObserver!: ResizeObserver;

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;
    this.ctx = canvas.getContext('2d')!;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement!);
    this.resize();

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) / this.W;
      this.mouseY = (e.clientY - r.top) / this.H;
    });

    this.spawnParticles();
    this.startLoop();
  }

  // ── Controls ────────────────────────────────────────────────
  setDrawMode(m: DrawMode): void { this.drawMode.set(m); }
  setColorMode(m: ColorMode): void { this.colorMode.set(m); }

  onParticleCountChange(e: Event): void {
    const v = +(e.target as HTMLInputElement).value;
    this.particleCount.set(v);
    this.spawnParticles();
  }

  onSpeedChange(e: Event): void {
    this.speed.set(+(e.target as HTMLInputElement).value);
  }

  onTrailChange(e: Event): void {
    this.trailAlpha.set(+(e.target as HTMLInputElement).value);
  }

  toggleRunning(): void {
    this.isRunning.set(!this.isRunning());
    if (this.isRunning()) this.startLoop();
  }

  clearCanvas(): void {
    this.ctx.clearRect(0, 0, this.W, this.H);
    this.spawnParticles();
  }

  // ── Internals ───────────────────────────────────────────────
  private resize(): void {
    const canvas = this.canvasRef.nativeElement;
    const p = canvas.parentElement!;
    this.W = canvas.width = p.clientWidth;
    this.H = canvas.height = p.clientHeight;
    this.mouseX = 0.5;
    this.mouseY = 0.5;
  }

  private spawnParticles(): void {
    this.particles = Array.from({ length: this.particleCount() }, () => this.newParticle());
  }

  private newParticle(): Particle {
    const life = 80 + Math.random() * 120;
    return {
      x: Math.random() * this.W,
      y: Math.random() * this.H,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      life,
      maxLife: life,
      size: 1.5 + Math.random() * 3,
      hue: Math.random() * 360,
    };
  }

  private startLoop(): void {
    cancelAnimationFrame(this.rafId);
    const loop = () => {
      if (!this.isRunning()) return;
      this.rafId = requestAnimationFrame(loop);
      if (this.drawMode() === 'particles') {
        this.renderParticles();
      } else {
        this.renderPixels();
      }
      this.t += 0.016;
    };
    loop();
  }

  /** Particle flow‑field animation — demonstrates canvas paths & fillStyle */
  private renderParticles(): void {
    const { ctx, W, H } = this;
    // Semi-transparent overlay creates the trail effect
    ctx.fillStyle = `rgba(5, 5, 16, ${this.trailAlpha()})`;
    ctx.fillRect(0, 0, W, H);

    const spd = this.speed();
    const mx = this.mouseX * W;
    const my = this.mouseY * H;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];

      // Flow field angle: combination of Perlin-like noise approximation + mouse pull
      const angle = this.flowAngle(p.x, p.y, this.t);
      const pull = 0.002;
      p.vx += Math.cos(angle) * 0.4 * spd + (mx - p.x) * pull;
      p.vy += Math.sin(angle) * 0.4 * spd + (my - p.y) * pull;

      // Damping
      p.vx *= 0.96;
      p.vy *= 0.96;

      p.x += p.vx;
      p.y += p.vy;
      p.life--;

      // Wrap / respawn
      if (p.life <= 0 || p.x < 0 || p.x > W || p.y < 0 || p.y > H) {
        Object.assign(this.particles[i], this.newParticle());
        continue;
      }

      const alpha = p.life / p.maxLife;
      const color = this.getColor(p.hue + this.t * 40, alpha);

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  /**
   * Pixel‑mode: writes directly to an ImageData buffer — demonstrates
   * low‑level pixel access via CanvasRenderingContext2D.createImageData
   */
  private renderPixels(): void {
    const { ctx, W, H, t } = this;
    const imageData = ctx.createImageData(W, H);
    const data = imageData.data;

    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const nx = px / W;
        const ny = py / H;

        // Three nested sine waves mixed together
        const v1 = Math.sin(nx * 12 + t * 1.2);
        const v2 = Math.sin(ny * 12 + t * 0.8);
        const v3 = Math.sin((nx + ny) * 8 + t);
        const v4 = Math.sin(
          Math.sqrt((nx - this.mouseX) ** 2 + (ny - this.mouseY) ** 2) * 20 + t * 1.5,
        );
        const v = ((v1 + v2 + v3 + v4) / 4 + 1) / 2; // → [0, 1]

        const idx = (py * W + px) * 4;
        const [r, g, b] = this.hsvToRgb((v + t * 0.05) % 1, 0.9, 0.95);
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imageData, 0, 0);
  }

  /** Smooth pseudo‑noise for the flow field direction */
  private flowAngle(x: number, y: number, t: number): number {
    const freq = 0.003;
    return (
      Math.sin(x * freq + t * 0.4) * Math.cos(y * freq + t * 0.3) * Math.PI * 2.5 +
      Math.sin((x + y) * freq * 0.7 + t * 0.2) * Math.PI
    );
  }

  private getColor(hue: number, alpha: number): string {
    const h = ((hue % 360) + 360) % 360;
    switch (this.colorMode()) {
      case 'fire': {
        const fh = 10 + (h / 360) * 40; // red → orange → yellow
        return `hsla(${fh}, 100%, 55%, ${alpha})`;
      }
      case 'ocean': {
        const oh = 180 + (h / 360) * 60; // cyan → blue
        return `hsla(${oh}, 90%, 55%, ${alpha})`;
      }
      case 'neon': {
        const nh = h > 180 ? 280 : 140; // magenta or lime
        return `hsla(${nh}, 100%, 65%, ${alpha})`;
      }
      default:
        return `hsla(${h}, 90%, 60%, ${alpha})`;
    }
  }

  /** Convert HSV [0–1] to RGB [0–255] */
  private hsvToRgb(h: number, s: number, v: number): [number, number, number] {
    const i = Math.floor(h * 6);
    const f = h * 6 - i;
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t2 = v * (1 - (1 - f) * s);
    let r = 0, g = 0, b = 0;
    switch (i % 6) {
      case 0: r = v; g = t2; b = p; break;
      case 1: r = q; g = v;  b = p; break;
      case 2: r = p; g = v;  b = t2; break;
      case 3: r = p; g = q;  b = v; break;
      case 4: r = t2; g = p; b = v; break;
      case 5: r = v; g = p;  b = q; break;
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
  }
}
