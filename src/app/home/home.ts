import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface ApiCard {
  route: string;
  title: string;
  icon: string;
  accent: string;
  bestFor: string;
  strength: string;
  latency: string;
  pickWhen: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomeComponent {
  readonly apis: ApiCard[] = [
    {
      route: '/audio',
      title: 'Web Audio API',
      icon: '♫',
      accent: '#6c63ff',
      bestFor: 'Sound synthesis, effects, spatial audio',
      strength: 'Precise timing; modular audio graph; AudioWorklet for DSP',
      latency: 'Low — sample‑accurate',
      pickWhen: 'Interactive music, generative sound, audio‑reactive visuals',
    },
    {
      route: '/canvas',
      title: 'Canvas 2D API',
      icon: '✦',
      accent: '#43e97b',
      bestFor: 'Procedural 2D drawing, pixel manipulation',
      strength: 'Simple API; easy pixel access via ImageData',
      latency: 'CPU‑bound; good for many 2D sketches',
      pickWhen: 'Quick generative sketches, pixel art, frame‑by‑frame visuals',
    },
    {
      route: '/webgl',
      title: 'WebGL (via canvas)',
      icon: '◈',
      accent: '#00c9ff',
      bestFor: 'GPU‑accelerated 2D/3D generative art, shaders',
      strength: 'Massive parallelism; GLSL shaders run on GPU',
      latency: 'High performance — best for heavy visuals',
      pickWhen: 'Shader‑based art, real‑time 3D, large particle systems',
    },
    {
      route: '/animations',
      title: 'Web Animations API',
      icon: '◉',
      accent: '#f7971e',
      bestFor: 'DOM element timing and synchronisation',
      strength: 'Native timing model; full playback controls',
      latency: 'Browser‑optimised for DOM animations',
      pickWhen: 'Syncing UI/DOM animations to audio or generative events',
    },
    {
      route: '/offscreen',
      title: 'OffscreenCanvas',
      icon: '⊡',
      accent: '#ee0979',
      bestFor: 'Rendering in Web Workers',
      strength: 'Moves heavy drawing off the main thread',
      latency: 'Improves responsiveness; works with WebGL/2D',
      pickWhen: 'Long‑running generative renders without blocking the UI',
    },
  ];
}
