import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';

type Palette = 'rainbow' | 'fire' | 'ocean' | 'mono';

/** Vertex shader — positions a full-screen quad in clip space */
const VERT_SRC = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

/** Fragment shader — animated plasma using nested sin/cos + HSV→RGB */
const FRAG_SRC = `
precision mediump float;

uniform float u_time;
uniform vec2  u_resolution;
uniform float u_speed;
uniform float u_complexity;
uniform int   u_palette;  // 0=rainbow 1=fire 2=ocean 3=mono

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float t  = u_time * u_speed;
  float cx = u_complexity;

  // Plasma: sum of sine waves at different frequencies/phases
  float v = sin(uv.x * cx + t)
          + sin(uv.y * cx + t * 0.8)
          + sin((uv.x + uv.y) * cx * 0.7 + t * 1.1)
          + sin(length(uv - vec2(0.5)) * cx * 1.5 - t * 0.9)
          + sin(uv.x * cx * 0.5 - uv.y * cx * 0.5 + t * 0.6);

  v = (v / 5.0 + 1.0) * 0.5; // normalise → [0, 1]

  vec3 color;

  if (u_palette == 1) {
    // Fire: dark red → orange → yellow
    color = vec3(v * 2.0, v * v, 0.0);
  } else if (u_palette == 2) {
    // Ocean: deep blue → cyan → white foam
    color = hsv2rgb(vec3(0.55 + v * 0.15, 1.0 - v * 0.4, v * 0.9 + 0.1));
  } else if (u_palette == 3) {
    // Monochrome with glow
    float g = pow(v, 0.5);
    color = vec3(g);
  } else {
    // Rainbow (default)
    color = hsv2rgb(vec3(v + t * 0.06, 0.85, 0.95));
  }

  gl_FragColor = vec4(color, 1.0);
}
`;

@Component({
  selector: 'app-webgl-demo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './webgl-demo.html',
  styleUrl: './webgl-demo.scss',
})
export class WebGLDemoComponent implements AfterViewInit, OnDestroy {
  @ViewChild('glCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly paused = signal(false);
  readonly speed = signal(0.6);
  readonly complexity = signal(8);
  readonly palette = signal<Palette>('rainbow');

  readonly palettes: Palette[] = ['rainbow', 'fire', 'ocean', 'mono'];

  private gl!: WebGLRenderingContext;
  private program!: WebGLProgram;
  private uniforms = {
    u_time: null as WebGLUniformLocation | null,
    u_resolution: null as WebGLUniformLocation | null,
    u_speed: null as WebGLUniformLocation | null,
    u_complexity: null as WebGLUniformLocation | null,
    u_palette: null as WebGLUniformLocation | null,
  };
  private rafId = 0;
  private startTime = performance.now();
  private resizeObserver!: ResizeObserver;

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;
    const gl = canvas.getContext('webgl');
    if (!gl) {
      console.error('WebGL not supported');
      return;
    }
    this.gl = gl;

    this.program = this.buildProgram(gl);
    this.cacheUniforms(gl);
    this.uploadVertices(gl);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement!);
    this.resize();

    this.startLoop();
  }

  // ── Controls ────────────────────────────────────────────────
  togglePaused(): void {
    this.paused.set(!this.paused());
    if (!this.paused()) this.startLoop();
  }

  setPalette(p: Palette): void { this.palette.set(p); }

  onSpeedChange(e: Event): void {
    this.speed.set(+(e.target as HTMLInputElement).value);
  }

  onComplexityChange(e: Event): void {
    this.complexity.set(+(e.target as HTMLInputElement).value);
  }

  // ── WebGL helpers ────────────────────────────────────────────
  private buildProgram(gl: WebGLRenderingContext): WebGLProgram {
    const vert = this.compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const frag = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vert);
    gl.attachShader(prog, frag);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) ?? 'Program link failed');
    }
    gl.useProgram(prog);
    return prog;
  }

  private compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader compile failed');
    }
    return shader;
  }

  private cacheUniforms(gl: WebGLRenderingContext): void {
    for (const name of Object.keys(this.uniforms) as (keyof typeof this.uniforms)[]) {
      this.uniforms[name] = gl.getUniformLocation(this.program, name);
    }
  }

  /** Upload a full-screen quad: two triangles covering clip space */
  private uploadVertices(gl: WebGLRenderingContext): void {
    const verts = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    const loc = gl.getAttribLocation(this.program, 'a_position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  private resize(): void {
    const canvas = this.canvasRef.nativeElement;
    const p = canvas.parentElement!;
    canvas.width = p.clientWidth;
    canvas.height = p.clientHeight;
    this.gl.viewport(0, 0, canvas.width, canvas.height);
  }

  private startLoop(): void {
    cancelAnimationFrame(this.rafId);
    const loop = () => {
      if (this.paused()) return;
      this.rafId = requestAnimationFrame(loop);
      this.render();
    };
    loop();
  }

  private render(): void {
    const gl = this.gl;
    const canvas = this.canvasRef.nativeElement;
    const t = (performance.now() - this.startTime) / 1000;

    const paletteIndex = this.palettes.indexOf(this.palette());

    gl.uniform1f(this.uniforms.u_time, t);
    gl.uniform2f(this.uniforms.u_resolution, canvas.width, canvas.height);
    gl.uniform1f(this.uniforms.u_speed, this.speed());
    gl.uniform1f(this.uniforms.u_complexity, this.complexity());
    gl.uniform1i(this.uniforms.u_palette, paletteIndex);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
  }
}
