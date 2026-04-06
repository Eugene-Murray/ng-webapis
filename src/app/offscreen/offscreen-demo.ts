import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';

/** Worker source as an inline string — avoids angular.json worker config */
const WORKER_SRC = `
// OffscreenCanvas wave-interference renderer
// Runs entirely off the main thread

let ctx, width, height, frameCount = 0, lastTime = performance.now();

// Source points that circle the canvas
const buildSources = (w, h) =>
  Array.from({ length: 7 }, (_, i) => ({
    x: w / 2 + Math.cos((i / 7) * Math.PI * 2) * w * 0.3,
    y: h / 2 + Math.sin((i / 7) * Math.PI * 2) * h * 0.3,
    freq: 0.016 + i * 0.003,
    phase: (i / 7) * Math.PI * 2,
  }));

let sources = [];
let t = 0;
let palette = 0; // 0=plasma 1=fire 2=ice

// --- colour helpers --------------------------------------------------
function plasmaColor(v, data, idx) {
  const r = Math.abs(Math.sin(v * Math.PI * 2)) * 255;
  const g = Math.abs(Math.sin(v * Math.PI * 2 + 2.094)) * 255;
  const b = Math.abs(Math.sin(v * Math.PI * 2 + 4.189)) * 255;
  data[idx]   = r; data[idx+1] = g; data[idx+2] = b; data[idx+3] = 255;
}
function fireColor(v, data, idx) {
  data[idx]   = Math.min(255, v * 2 * 255);
  data[idx+1] = Math.max(0, v * 2 - 1) * 255;
  data[idx+2] = 0;
  data[idx+3] = 255;
}
function iceColor(v, data, idx) {
  data[idx]   = Math.floor(v * v * 80);
  data[idx+1] = Math.floor(v * 180);
  data[idx+2] = Math.floor(80 + v * 175);
  data[idx+3] = 255;
}

// --- render loop -------------------------------------------------------
function render() {
  const imageData = ctx.createImageData(width, height);
  const data = imageData.data;

  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      let val = 0;
      for (const s of sources) {
        const dist = Math.sqrt((px - s.x) ** 2 + (py - s.y) ** 2);
        val += Math.sin(dist * s.freq - t + s.phase);
      }
      val = (val / sources.length + 1) * 0.5; // → [0, 1]

      const idx = (py * width + px) * 4;
      if      (palette === 1) fireColor(val, data, idx);
      else if (palette === 2) iceColor(val, data, idx);
      else                    plasmaColor(val, data, idx);
    }
  }
  ctx.putImageData(imageData, 0, 0);

  t += 0.05;
  frameCount++;
  const now = performance.now();
  if (now - lastTime >= 800) {
    const fps = (frameCount / ((now - lastTime) / 1000)).toFixed(1);
    self.postMessage({ type: 'fps', fps: parseFloat(fps) });
    frameCount = 0;
    lastTime = now;
  }

  requestAnimationFrame(render);
}

// --- message handler ---------------------------------------------------
self.onmessage = (evt) => {
  const msg = evt.data;
  switch (msg.type) {
    case 'init': {
      const canvas = msg.canvas;
      width  = msg.width;
      height = msg.height;
      canvas.width  = width;
      canvas.height = height;
      ctx = canvas.getContext('2d');
      sources = buildSources(width, height);
      render();
      break;
    }
    case 'resize':
      width  = msg.width;
      height = msg.height;
      sources = buildSources(width, height);
      break;
    case 'palette':
      palette = msg.value;
      break;
  }
};
`;

type Palette = 'plasma' | 'fire' | 'ice';

@Component({
  selector: 'app-offscreen-demo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './offscreen-demo.html',
  styleUrl: './offscreen-demo.scss',
})
export class OffscreenDemoComponent implements AfterViewInit, OnDestroy {
  @ViewChild('displayCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  /** Frames per second reported by the worker */
  readonly workerFps = signal(0);
  /** Incrementing counter on the main thread (shows UI responsiveness) */
  readonly mainCounter = signal(0);
  readonly palette = signal<Palette>('plasma');

  readonly palettes: Palette[] = ['plasma', 'fire', 'ice'];

  private worker: Worker | null = null;
  private mainRafId = 0;
  private resizeObserver!: ResizeObserver;

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;

    // Spawn inline worker from a blob URL — no angular.json changes needed
    const blob = new Blob([WORKER_SRC], { type: 'text/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    this.worker = new Worker(workerUrl);
    URL.revokeObjectURL(workerUrl);

    this.worker.onmessage = (e) => {
      if (e.data.type === 'fps') this.workerFps.set(e.data.fps);
    };

    // Transfer canvas control to worker
    const offscreen = canvas.transferControlToOffscreen();
    const rect = canvas.getBoundingClientRect();
    this.worker.postMessage(
      { type: 'init', canvas: offscreen, width: Math.floor(rect.width) || 640, height: Math.floor(rect.height) || 400 },
      [offscreen],
    );

    // Observe parent size and forward resize messages to worker
    this.resizeObserver = new ResizeObserver(() => {
      const p = canvas.parentElement!;
      this.worker?.postMessage({ type: 'resize', width: p.clientWidth, height: p.clientHeight });
    });
    this.resizeObserver.observe(canvas.parentElement!);

    // Main-thread loop — just increments a counter to prove responsiveness
    const mainLoop = () => {
      this.mainRafId = requestAnimationFrame(mainLoop);
      this.mainCounter.update((n) => n + 1);
    };
    mainLoop();
  }

  setPalette(p: Palette): void {
    this.palette.set(p);
    this.worker?.postMessage({ type: 'palette', value: this.palettes.indexOf(p) });
  }

  ngOnDestroy(): void {
    this.worker?.terminate();
    cancelAnimationFrame(this.mainRafId);
    this.resizeObserver?.disconnect();
  }
}
