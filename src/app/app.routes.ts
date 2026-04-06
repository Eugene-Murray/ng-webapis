import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./home/home').then((m) => m.HomeComponent),
  },
  {
    path: 'audio',
    loadComponent: () => import('./audio/audio-demo').then((m) => m.AudioDemoComponent),
  },
  {
    path: 'canvas',
    loadComponent: () => import('./canvas/canvas-demo').then((m) => m.CanvasDemoComponent),
  },
  {
    path: 'webgl',
    loadComponent: () => import('./webgl/webgl-demo').then((m) => m.WebGLDemoComponent),
  },
  {
    path: 'animations',
    loadComponent: () =>
      import('./animations/animations-demo').then((m) => m.AnimationsDemoComponent),
  },
  {
    path: 'offscreen',
    loadComponent: () =>
      import('./offscreen/offscreen-demo').then((m) => m.OffscreenDemoComponent),
  },
  { path: '**', redirectTo: '' },
];

