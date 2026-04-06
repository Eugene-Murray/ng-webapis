import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-audio-demo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './audio-demo.html',
  styleUrl: './audio-demo.scss',
})
export class AudioDemoComponent implements AfterViewInit, OnDestroy {
  @ViewChild('freqCanvas') freqCanvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('waveCanvas') waveCanvasRef!: ElementRef<HTMLCanvasElement>;

  // Reactive state
  readonly isPlaying = signal(false);
  readonly frequency = signal(440);
  readonly volume = signal(0.5);
  readonly waveform = signal<OscillatorType>('sine');
  readonly filterType = signal<BiquadFilterType>('lowpass');
  readonly filterFreq = signal(2000);
  readonly filterQ = signal(1);
  readonly delayTime = signal(0);
  readonly delayFeedback = signal(0.3);

  readonly waveforms: OscillatorType[] = ['sine', 'square', 'sawtooth', 'triangle'];
  readonly filterTypes: BiquadFilterType[] = ['lowpass', 'highpass', 'bandpass', 'notch'];

  /** Chromatic note presets (C3 – B4) */
  readonly notePresets: { label: string; freq: number }[] = [
    { label: 'C3', freq: 130.81 },
    { label: 'D3', freq: 146.83 },
    { label: 'E3', freq: 164.81 },
    { label: 'F3', freq: 174.61 },
    { label: 'G3', freq: 196.0 },
    { label: 'A3', freq: 220.0 },
    { label: 'B3', freq: 246.94 },
    { label: 'C4', freq: 261.63 },
    { label: 'D4', freq: 293.66 },
    { label: 'E4', freq: 329.63 },
    { label: 'F4', freq: 349.23 },
    { label: 'G4', freq: 392.0 },
    { label: 'A4', freq: 440.0 },
    { label: 'B4', freq: 493.88 },
    { label: 'C5', freq: 523.25 },
    { label: 'D5', freq: 587.33 },
  ];

  // Audio graph nodes
  private audioCtx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private delayNode: DelayNode | null = null;
  private feedbackNode: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private rafId = 0;

  ngAfterViewInit(): void {
    this.startVizLoop();
  }

  // ── Playback ────────────────────────────────────────────────
  togglePlay(): void {
    if (this.isPlaying()) {
      this.stopAudio();
    } else {
      this.startAudio();
    }
  }

  private startAudio(): void {
    this.audioCtx = new AudioContext();

    // 1. Source: oscillator
    this.osc = this.audioCtx.createOscillator();
    this.osc.type = this.waveform();
    this.osc.frequency.value = this.frequency();

    // 2. Volume: gain node
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.value = this.volume();

    // 3. Tone shaping: biquad filter
    this.filterNode = this.audioCtx.createBiquadFilter();
    this.filterNode.type = this.filterType();
    this.filterNode.frequency.value = this.filterFreq();
    this.filterNode.Q.value = this.filterQ();

    // 4. Time‑based effect: delay with feedback loop
    this.delayNode = this.audioCtx.createDelay(2.0);
    this.delayNode.delayTime.value = this.delayTime();
    this.feedbackNode = this.audioCtx.createGain();
    this.feedbackNode.gain.value = this.delayFeedback();

    // 5. Analysis / visualisation
    this.analyserNode = this.audioCtx.createAnalyser();
    this.analyserNode.fftSize = 2048;
    this.analyserNode.smoothingTimeConstant = 0.85;

    // Routing:
    //  osc → gain → filter → analyser → destination
    //                      ↘ delay ⇄ feedbackGain → analyser
    this.osc.connect(this.gainNode);
    this.gainNode.connect(this.filterNode);
    this.filterNode.connect(this.analyserNode);
    this.filterNode.connect(this.delayNode);
    this.delayNode.connect(this.feedbackNode);
    this.feedbackNode.connect(this.delayNode); // feedback loop
    this.delayNode.connect(this.analyserNode);
    this.analyserNode.connect(this.audioCtx.destination);

    this.osc.start();
    this.isPlaying.set(true);
  }

  private stopAudio(): void {
    this.osc?.stop();
    this.audioCtx?.close();
    this.osc = null;
    this.gainNode = null;
    this.filterNode = null;
    this.delayNode = null;
    this.feedbackNode = null;
    this.analyserNode = null;
    this.audioCtx = null;
    this.isPlaying.set(false);
  }

  // ── Controls ────────────────────────────────────────────────
  playNote(freq: number): void {
    this.frequency.set(freq);
    if (this.osc && this.audioCtx) {
      this.osc.frequency.setTargetAtTime(freq, this.audioCtx.currentTime, 0.01);
    }
  }

  setWaveform(type: OscillatorType): void {
    this.waveform.set(type);
    if (this.osc) this.osc.type = type;
  }

  setFilterType(type: BiquadFilterType): void {
    this.filterType.set(type);
    if (this.filterNode) this.filterNode.type = type;
  }

  onFreqChange(e: Event): void {
    const v = +(e.target as HTMLInputElement).value;
    this.frequency.set(v);
    if (this.osc && this.audioCtx) {
      this.osc.frequency.setTargetAtTime(v, this.audioCtx.currentTime, 0.01);
    }
  }

  onVolumeChange(e: Event): void {
    const v = +(e.target as HTMLInputElement).value;
    this.volume.set(v);
    if (this.gainNode && this.audioCtx) {
      this.gainNode.gain.setTargetAtTime(v, this.audioCtx.currentTime, 0.01);
    }
  }

  onFilterFreqChange(e: Event): void {
    const v = +(e.target as HTMLInputElement).value;
    this.filterFreq.set(v);
    if (this.filterNode && this.audioCtx) {
      this.filterNode.frequency.setTargetAtTime(v, this.audioCtx.currentTime, 0.01);
    }
  }

  onFilterQChange(e: Event): void {
    const v = +(e.target as HTMLInputElement).value;
    this.filterQ.set(v);
    if (this.filterNode && this.audioCtx) {
      this.filterNode.Q.setTargetAtTime(v, this.audioCtx.currentTime, 0.01);
    }
  }

  onDelayTimeChange(e: Event): void {
    const v = +(e.target as HTMLInputElement).value;
    this.delayTime.set(v);
    if (this.delayNode && this.audioCtx) {
      this.delayNode.delayTime.setTargetAtTime(v, this.audioCtx.currentTime, 0.01);
    }
  }

  onDelayFeedbackChange(e: Event): void {
    const v = +(e.target as HTMLInputElement).value;
    this.delayFeedback.set(v);
    if (this.feedbackNode && this.audioCtx) {
      this.feedbackNode.gain.setTargetAtTime(v, this.audioCtx.currentTime, 0.01);
    }
  }

  // ── Canvas visualisation ─────────────────────────────────────
  private startVizLoop(): void {
    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      this.drawFrequencyBars();
      this.drawOscilloscope();
    };
    loop();
  }

  private drawFrequencyBars(): void {
    const canvas = this.freqCanvasRef?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = canvas.width;
    const H = canvas.height;

    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, W, H);

    if (!this.analyserNode) {
      ctx.strokeStyle = 'rgba(108,99,255,0.18)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (H * i) / 4);
        ctx.lineTo(W, (H * i) / 4);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(108,99,255,0.45)';
      ctx.font = '13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Press ▶ Play to start audio', W / 2, H / 2 + 5);
      return;
    }

    const bufLen = this.analyserNode.frequencyBinCount;
    const freqData = new Uint8Array(bufLen);
    this.analyserNode.getByteFrequencyData(freqData);

    const barW = W / bufLen;
    for (let i = 0; i < bufLen; i++) {
      const barH = (freqData[i] / 255) * H;
      const hue = 240 + (i / bufLen) * 100; // indigo → cyan
      const lum = 35 + (freqData[i] / 255) * 35;
      ctx.fillStyle = `hsl(${hue}, 100%, ${lum}%)`;
      ctx.fillRect(i * barW, H - barH, barW + 0.5, barH);
    }
  }

  private drawOscilloscope(): void {
    const canvas = this.waveCanvasRef?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = canvas.width;
    const H = canvas.height;

    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, W, H);

    // Centre guide line
    ctx.strokeStyle = 'rgba(108,99,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, H / 2);
    ctx.lineTo(W, H / 2);
    ctx.stroke();

    if (!this.analyserNode) return;

    const bufLen = this.analyserNode.fftSize;
    const timeData = new Uint8Array(bufLen);
    this.analyserNode.getByteTimeDomainData(timeData);

    ctx.strokeStyle = '#7c6fff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#7c6fff';
    ctx.shadowBlur = 6;
    ctx.beginPath();

    for (let i = 0; i < bufLen; i++) {
      const v = timeData[i] / 128.0;
      const x = (i / bufLen) * W;
      const y = (v * H) / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.stopAudio();
  }
}
