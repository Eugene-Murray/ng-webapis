import {
  Component,
  ElementRef,
  QueryList,
  ViewChildren,
  AfterViewInit,
  OnDestroy,
  signal,
  computed,
} from '@angular/core';
import { CommonModule } from '@angular/common';

type Effect = 'bounce' | 'spin' | 'wave' | 'morph' | 'pulse' | 'slide';

@Component({
  selector: 'app-animations-demo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './animations-demo.html',
  styleUrl: './animations-demo.scss',
})
export class AnimationsDemoComponent implements AfterViewInit, OnDestroy {
  @ViewChildren('box') boxRefs!: QueryList<ElementRef<HTMLDivElement>>;

  readonly effect = signal<Effect>('bounce');
  readonly duration = signal(900);
  readonly stagger = signal(60);
  readonly playbackRate = signal(1.0);
  readonly running = signal(false);
  readonly iterCount = signal<number | 'Infinity'>('Infinity');

  readonly effects: Effect[] = ['bounce', 'spin', 'wave', 'morph', 'pulse', 'slide'];
  readonly boxes = Array.from({ length: 20 }, (_, i) => i);

  readonly iterLabel = computed(() =>
    this.iterCount() === 'Infinity' ? '∞' : String(this.iterCount()),
  );

  /** Live stats from getAnimations() */
  readonly liveStats = signal<string>('');

  private animations: Animation[] = [];
  private statsInterval = 0;

  ngAfterViewInit(): void {
    this.statsInterval = window.setInterval(() => this.updateStats(), 400);
  }

  // ── Controls ────────────────────────────────────────────────
  setEffect(e: Effect): void {
    this.effect.set(e);
    if (this.running()) this.animate();
  }

  onDurationChange(e: Event): void {
    this.duration.set(+(e.target as HTMLInputElement).value);
    if (this.running()) this.animate();
  }

  onStaggerChange(e: Event): void {
    this.stagger.set(+(e.target as HTMLInputElement).value);
    if (this.running()) this.animate();
  }

  onRateChange(e: Event): void {
    const rate = +(e.target as HTMLInputElement).value;
    this.playbackRate.set(rate);
    this.animations.forEach((a) => (a.playbackRate = rate));
  }

  setIterCount(val: number | 'Infinity'): void {
    this.iterCount.set(val);
    if (this.running()) this.animate();
  }

  animate(): void {
    // Cancel existing animations cleanly
    this.animations.forEach((a) => a.cancel());
    this.animations = [];

    const timing: KeyframeAnimationOptions = {
      duration: this.duration(),
      iterations: this.iterCount() === 'Infinity' ? Infinity : (this.iterCount() as number),
      easing: 'ease-in-out',
      fill: 'both',
    };

    this.boxRefs.forEach((ref, i) => {
      const anim = ref.nativeElement.animate(this.getKeyframes(i), {
        ...timing,
        delay: i * this.stagger(),
        playbackRate: this.playbackRate(),
      });
      this.animations.push(anim);
    });

    this.running.set(true);
  }

  pauseAll(): void {
    this.animations.forEach((a) => a.pause());
  }

  resumeAll(): void {
    this.animations.forEach((a) => a.play());
  }

  reverseAll(): void {
    this.animations.forEach((a) => a.reverse());
  }

  cancelAll(): void {
    this.animations.forEach((a) => a.cancel());
    this.animations = [];
    this.running.set(false);
  }

  // ── Keyframes per effect ─────────────────────────────────────
  private getKeyframes(index: number): Keyframe[] {
    const colors = [
      '#6c63ff', '#43e97b', '#f7971e', '#ee0979', '#00c9ff',
      '#a8edea', '#fed6e3', '#fddb92', '#d1fdff', '#96fbc4',
    ];
    const color = colors[index % colors.length];

    switch (this.effect()) {
      case 'spin':
        return [
          { transform: 'rotate(0deg) scale(1)', background: color },
          { transform: 'rotate(180deg) scale(0.6)', background: this.shiftHue(color, 180) },
          { transform: 'rotate(360deg) scale(1)', background: color },
        ];

      case 'wave':
        return [
          { transform: 'translateY(0px)', opacity: '1' },
          { transform: 'translateY(-50px)', opacity: '0.7' },
          { transform: 'translateY(0px)', opacity: '1' },
        ];

      case 'morph':
        return [
          { borderRadius: '4px', transform: 'scale(1) rotate(0deg)', background: color },
          { borderRadius: '50%', transform: 'scale(1.4) rotate(90deg)', background: '#ee0979' },
          { borderRadius: '4px', transform: 'scale(0.8) rotate(180deg)', background: '#43e97b' },
          { borderRadius: '50%', transform: 'scale(1.4) rotate(270deg)', background: '#00c9ff' },
          { borderRadius: '4px', transform: 'scale(1) rotate(360deg)', background: color },
        ];

      case 'pulse':
        return [
          { transform: 'scale(1)', opacity: '1', boxShadow: `0 0 0 0 ${color}` },
          { transform: 'scale(1.35)', opacity: '0.7', boxShadow: `0 0 20px 8px ${color}66` },
          { transform: 'scale(1)', opacity: '1', boxShadow: `0 0 0 0 ${color}` },
        ];

      case 'slide':
        return [
          { transform: 'translateX(0) scaleX(1)', background: color },
          { transform: 'translateX(30px) scaleX(1.15)', background: this.shiftHue(color, 120) },
          { transform: 'translateX(0) scaleX(1)', background: color },
        ];

      case 'bounce':
      default:
        return [
          { transform: 'translateY(0px) scale(1)', easing: 'cubic-bezier(0.215,0.61,0.355,1)' },
          { transform: 'translateY(-10px) scale(1.05)', easing: 'cubic-bezier(0.755,0.05,0.855,0.06)' },
          { transform: 'translateY(-50px) scale(1.1)', easing: 'cubic-bezier(0.215,0.61,0.355,1)' },
          { transform: 'translateY(-10px) scale(0.95)', easing: 'cubic-bezier(0.755,0.05,0.855,0.06)' },
          { transform: 'translateY(0px) scale(1)' },
        ];
    }
  }

  /** Approximate hue shift for colour variety (CSS hsl not available in keyframe background) */
  private shiftHue(hex: string, deg: number): string {
    const hues: Record<string, number> = {
      '#6c63ff': 245, '#43e97b': 145, '#f7971e': 35, '#ee0979': 335,
      '#00c9ff': 195, '#a8edea': 175, '#fed6e3': 345, '#fddb92': 45,
      '#d1fdff': 185, '#96fbc4': 155,
    };
    const h = ((hues[hex] ?? 0) + deg) % 360;
    return `hsl(${h}, 80%, 65%)`;
  }

  private updateStats(): void {
    const all = document.getAnimations();
    const byState = { running: 0, paused: 0, finished: 0, idle: 0 };
    for (const a of all) {
      const s = a.playState as keyof typeof byState;
      if (s in byState) byState[s]++;
    }
    this.liveStats.set(
      `document.getAnimations() → ${all.length} total  ` +
      `▶ ${byState.running}  ⏸ ${byState.paused}  ✓ ${byState.finished}`,
    );
  }

  ngOnDestroy(): void {
    clearInterval(this.statsInterval);
    this.animations.forEach((a) => a.cancel());
  }
}
