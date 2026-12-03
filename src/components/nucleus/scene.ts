/**
 * O Núcleo Laplace em 3D (WebGL, Three.js).
 *
 * Mesma esfera do kit: negra, com luz dourada de recorte vinda do alto à
 * direita, uma órbita com os pontos rubro e azul e partículas em volta.
 * A luz é fixa em relação à câmera; a esfera gira por baixo dela, e as
 * costuras gravadas na superfície deixam o giro visível. Nos estágios da
 * Sequência Laplace a esfera reage e, na conclusão, abre-se em camadas.
 */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, FrontSide, Group, Mesh,
  MeshBasicMaterial, PerspectiveCamera, Points, RingGeometry, Scene, ShaderMaterial, SphereGeometry, Sprite,
  SpriteMaterial, TorusGeometry, WebGLRenderer,
} from "three";

const GOLD = 0xd9bc75, RUBRO = 0xf0444c, AZUL = 0x2594ef;

const VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vObj;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  vP = mv.xyz;
  vObj = position;
  gl_Position = projectionMatrix * mv;
}`;

// Casca externa: preto polido, recorte dourado, costuras e faixa de varredura.
const FRAG = /* glsl */ `
precision highp float;
varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vObj;
uniform float uLum; uniform float uScan; uniform float uScanOn; uniform float uRadius; uniform float uInner;
uniform float uCore;
const vec3 GOLD = vec3(0.851, 0.737, 0.459);
const vec3 WARM = vec3(1.0, 0.89, 0.68);
float line(float v, float w) { return 1.0 - smoothstep(0.0, w, abs(v)); }
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(vV);
  vec3 o = vObj / uRadius;
  float lon = atan(o.z, o.x);
  float mer = line(fract(lon * 6.0 / 3.14159265 + 0.5) - 0.5, 0.02) * (1.0 - smoothstep(0.82, 0.98, abs(o.y)));
  if (uInner > 0.5) {
    // Face interna das cascas: só aparece com a esfera aberta, acesa pelo núcleo.
    // Mais clara junto ao corte (perto do núcleo), escura no fundo da calota.
    float depth = smoothstep(0.0, 1.0, abs(o.y));
    float lit = (0.03 + 0.42 * uCore) * (1.0 - 0.82 * depth) * (0.45 + 0.55 * abs(dot(N, V)));
    vec3 c = mix(GOLD, WARM, 0.35) * lit * (1.0 - 0.6 * mer);
    gl_FragColor = vec4(c, 1.0);
    return;
  }
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, 3.4);
  vec3 L = normalize(vec3(0.74, 0.60, -0.30));
  float side = smoothstep(0.05, 0.95, dot(N, L));
  // corpo: preto fosco com um grão muito fino
  float grain = fract(sin(dot(floor(o.xy * 240.0) + floor(o.z * 240.0), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 col = vec3(0.013, 0.012, 0.011) + vec3(0.006) * grain;
  // brilho amplo e discreto do estúdio
  col += vec3(0.030, 0.027, 0.022) * pow(max(dot(N, normalize(vec3(0.5, 0.7, 0.5))), 0.0), 2.0);
  // luz de recorte: branca e quente no fio, dourada ao se espalhar
  col += GOLD * fres * side * (0.25 + 1.25 * uLum);
  col += WARM * pow(fres, 2.2) * side * (0.5 + 2.2 * uLum);
  col += vec3(1.0, 0.72, 0.42) * pow(1.0 - ndv, 1.6) * side * side * 0.10 * (0.4 + uLum);
  // contraluz fria muito leve do lado oposto
  col += vec3(0.04, 0.06, 0.09) * fres * smoothstep(0.2, 0.95, dot(N, normalize(vec3(-0.8, -0.35, -0.3)))) * 0.5;
  // costuras gravadas: paralelos nas emendas das camadas e meridianos finos
  float lat = line(o.y - 0.588, 0.010) + line(o.y, 0.010) + line(o.y + 0.588, 0.010);
  float seams = clamp(lat + mer * 0.4, 0.0, 1.0);
  col = mix(col, col * 0.4, seams * 0.7);
  col += GOLD * seams * (0.035 + 0.55 * fres * side + 0.25 * uCore);
  // I · faixa de luz percorrendo o disco
  float band = exp(-pow((vP.x - uScan) / 0.16, 2.0)) * uScanOn;
  col += WARM * band * (0.14 + 0.5 * seams + 0.35 * fres);
  gl_FragColor = vec4(col, 1.0);
}`;

function glowTexture(inner: string, outer: string): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.25, outer);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

/** Gerador determinístico para a nuvem de partículas (mesma nuvem em toda visita). */
function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

export interface NucleusScene {
  setStage(stage: number | undefined): void;
  /** Arrasto: variação em radianos. */
  rotateBy(dx: number, dy: number): void;
  setDragging(on: boolean): void;
  /** Inclinação suave vinda do cursor ou do giroscópio, de -1 a 1. */
  setTilt(x: number, y: number): void;
  pulse(): void;
  setRunning(on: boolean): void;
  resize(): void;
  dispose(): void;
}

interface Options {
  onFirstFrame: () => void;
  /** Chamado se o aparelho não sustentar a animação. */
  onSlow: () => void;
}

export function createNucleus(canvas: HTMLCanvasElement, opts: Options): NucleusScene {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 30);
  camera.position.set(0, -0.06, 5.97);

  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };

  // ── Esfera em camadas ────────────────────────────────────────────
  const root = new Group(); // gira com o arrasto
  scene.add(root);
  const uniforms = { uLum: { value: 0.6 }, uScan: { value: -2 }, uScanOn: { value: 0 }, uCore: { value: 0 } };
  const shellMaterial = (radius: number, inner: boolean) => keep(new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: inner ? BackSide : FrontSide,
    uniforms: { ...uniforms, uRadius: { value: radius }, uInner: { value: inner ? 1 : 0 } },
  }));
  interface Band { group: Group; lift: number; spin: number }
  const bands: Band[] = [];
  const addBands = (radius: number, cuts: number[], lifts: number[], spins: number[]) => {
    const outer = shellMaterial(radius, false), inner = shellMaterial(radius, true);
    for (let i = 0; i < cuts.length - 1; i++) {
      const geo = keep(new SphereGeometry(radius, 96, 24, 0, Math.PI * 2, cuts[i] * Math.PI, (cuts[i + 1] - cuts[i]) * Math.PI));
      const group = new Group();
      group.add(new Mesh(geo, outer), new Mesh(geo, inner));
      root.add(group);
      bands.push({ group, lift: lifts[i], spin: spins[i] });
    }
  };
  // acos(±0,588) ≈ 0,30π e 0,70π: as emendas coincidem com as costuras do shader.
  addBands(1, [0, 0.3, 0.5, 0.7, 1], [0.5, 0.17, -0.17, -0.5], [0.5, -0.8, 0.8, -0.5]);
  addBands(0.7, [0, 0.5, 1], [0.2, -0.2], [-1.2, 1.2]);

  const coreMat = keep(new MeshBasicMaterial({ color: new Color(0xffd89a), transparent: true, opacity: 0 }));
  const core = new Mesh(keep(new SphereGeometry(0.3, 48, 24)), coreMat);
  root.add(core);
  const glowTex = keep(glowTexture("rgba(255,226,170,1)", "rgba(217,160,80,.4)"));
  const glowMat = keep(new SpriteMaterial({ map: glowTex, blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
  const glow = new Sprite(glowMat);
  glow.renderOrder = 5;
  root.add(glow);

  // Halo do recorte (atrás da esfera, que encobre o centro) e luz de piso, como no render do kit.
  const haloTex = keep(glowTexture("rgba(255,226,174,.9)", "rgba(232,168,96,.38)"));
  const haloMat = keep(new SpriteMaterial({ map: haloTex, blending: AdditiveBlending, transparent: true, opacity: 0.5, depthWrite: false }));
  const halo = new Sprite(haloMat);
  halo.position.set(0.56, 0.46, -0.6);
  halo.scale.setScalar(2.35);
  scene.add(halo);
  const floorMat = keep(new SpriteMaterial({ map: haloTex, blending: AdditiveBlending, transparent: true, opacity: 0.3, depthWrite: false }));
  const floor = new Sprite(floorMat);
  floor.position.set(0.1, -1.1, 0.2);
  floor.scale.set(2.6, 0.42, 1);
  scene.add(floor);

  // ── Órbitas ──────────────────────────────────────────────────────
  const ringGeo = (r: number, tube = 0.0045) => keep(new TorusGeometry(r, tube, 6, 220)).rotateX(Math.PI / 2);
  const orbitMat = keep(new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.62 }));
  const orbit = new Group();
  orbit.rotation.set(0.344, 0, -0.314);
  const orbitSpin = new Group();
  orbit.add(orbitSpin);
  orbitSpin.add(new Mesh(ringGeo(1.42), orbitMat));
  const dotGeo = keep(new SphereGeometry(0.034, 20, 12));
  const dotTex = keep(glowTexture("rgba(255,255,255,1)", "rgba(255,255,255,.35)"));
  const dotMats: (MeshBasicMaterial | SpriteMaterial)[] = [orbitMat];
  const addDot = (color: number, angle: number) => {
    const m = keep(new MeshBasicMaterial({ color, transparent: true }));
    const dot = new Mesh(dotGeo, m);
    dot.position.set(Math.cos(angle) * 1.42, 0, Math.sin(angle) * 1.42);
    const halo = new Sprite(keep(new SpriteMaterial({ map: dotTex, color, blending: AdditiveBlending, transparent: true, opacity: 0.85, depthWrite: false })));
    halo.scale.setScalar(0.26);
    dot.add(halo);
    orbitSpin.add(dot);
    dotMats.push(m, halo.material);
  };
  addDot(RUBRO, -0.62);
  addDot(AZUL, Math.PI - 0.5);
  scene.add(orbit);

  const extraMat = keep(new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0 }));
  const extras: { spin: Group; speed: number }[] = [];
  for (const [r, rx, rz, speed] of [[1.5, 0.24, 0.6, 0.52], [1.33, 1.12, -0.2, -0.39], [1.62, 0.7, 1.9, 0.31]] as const) {
    const g = new Group();
    g.rotation.set(rx, 0, rz);
    const spin = new Group();
    spin.add(new Mesh(ringGeo(r, 0.003), extraMat));
    const bead = new Mesh(keep(new SphereGeometry(0.02, 12, 8)), extraMat);
    bead.position.set(r, 0, 0);
    spin.add(bead);
    g.add(spin);
    scene.add(g);
    extras.push({ spin, speed });
  }

  // IV · anel de conferência, sempre de frente para a câmera
  const pulseMat = keep(new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false }));
  const pulseRing = new Mesh(keep(new RingGeometry(1.185, 1.2, 160)), pulseMat);
  scene.add(pulseRing);

  // ── Partículas ───────────────────────────────────────────────────
  const rand = mulberry(2204);
  const COUNT = 140;
  const pos = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const r = 1.32 + rand() * 0.75, th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1);
    pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.8, r * Math.sin(ph) * Math.sin(th)], i * 3);
  }
  const pGeo = keep(new BufferGeometry());
  pGeo.setAttribute("position", new BufferAttribute(pos, 3));
  const pMat = keep(new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.4 }, uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime; uniform float uScale; varying float vTw;
      void main() {
        vec3 p = position;
        float k = position.x * 7.3 + position.z * 3.1;
        p += 0.035 * vec3(sin(uTime * 0.5 + k), cos(uTime * 0.4 + k * 1.7), sin(uTime * 0.3 + k * 0.6));
        vTw = 0.45 + 0.55 * sin(uTime * 0.9 + k * 2.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uScale * (1.6 + 1.6 * fract(k)) * (6.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      precision mediump float; uniform float uOpacity; varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d) * vTw * uOpacity;
        gl_FragColor = vec4(vec3(0.851, 0.737, 0.459) * a, a);
      }`,
  }));
  const particles = new Points(pGeo, pMat);
  scene.add(particles);

  // ── Estado ───────────────────────────────────────────────────────
  let stage: number | undefined;
  const target = { lum: 0.6, scan: 0, extra: 0, orbit: 1, orbitSpeed: 0.26, open: 0, ring: 0, particles: 0.4 };
  const cur = { ...target };
  let yaw = 0.5, pitch = 0.1, vYaw = 0, vPitch = 0, dragging = false;
  let tiltX = 0, tiltY = 0, curTiltX = 0, curTiltY = 0;
  let orbitAngle = 0, flare = 0, tap = -1, time = 0;
  let running = false, raf = 0, last = 0, frames = 0, slowAcc = 0, first = true, disposed = false;

  function setStage(next: number | undefined) {
    if (next === 6 && stage !== 6) flare = 1;
    stage = next;
    const s = next ?? 0;
    target.lum = [0.6, 0.35, 0.55, 0.8, 1, 0.45, 0.45][s] ?? 0.6;
    target.scan = s === 1 ? 1 : 0;
    target.extra = s === 2 || s === 3 ? 1 : 0;
    target.orbit = s >= 5 ? 0 : 1;
    target.orbitSpeed = s === 2 || s === 3 ? 0.9 : 0.26;
    target.open = s === 3 || s === 4 ? 0.16 : s >= 5 ? 1 : 0;
    target.ring = s === 4 ? 1 : 0;
    target.particles = s >= 2 && s <= 4 ? 1 : s >= 5 ? 0.7 : 0.4;
  }

  function frame(now: number) {
    if (!running || disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;

    // medição: se os primeiros quadros forem lentos demais, volta para a imagem
    if (frames < 90) {
      frames++;
      if (frames > 20) slowAcc += dt;
      if (frames === 90 && slowAcc / 70 > 0.045) { opts.onSlow(); return; }
    }

    const k = 1 - Math.exp(-dt * 3.2);
    for (const key of Object.keys(cur) as (keyof typeof cur)[]) cur[key] = lerp(cur[key], target[key], k);

    // rotação: inércia do arrasto + giro lento de repouso
    if (!dragging) {
      yaw += vYaw * dt + 0.1 * dt;
      pitch += vPitch * dt;
      vYaw *= Math.exp(-dt * 2.2);
      vPitch *= Math.exp(-dt * 2.2);
      pitch = lerp(pitch, 0.1, 1 - Math.exp(-dt * 0.8));
    }
    pitch = Math.max(-0.7, Math.min(0.7, pitch));
    curTiltX = lerp(curTiltX, tiltX, 1 - Math.exp(-dt * 4));
    curTiltY = lerp(curTiltY, tiltY, 1 - Math.exp(-dt * 4));
    root.rotation.set(pitch + curTiltY * 0.16, yaw + curTiltX * 0.22, 0);

    // luz: em repouso, respira
    const breathe = stage === undefined ? 0.55 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.35)) : cur.lum;
    uniforms.uLum.value = breathe;
    uniforms.uScanOn.value = cur.scan;
    uniforms.uScan.value = Math.sin(time * 2.1) * 1.15;

    // abertura em camadas
    const open = ease(Math.max(0, Math.min(1, cur.open)));
    for (const b of bands) {
      b.group.position.y = b.lift * open;
      b.group.rotation.y += b.spin * open * dt * 0.5;
    }
    const coreOn = Math.max(0, (open - 0.08) / 0.92);
    uniforms.uCore.value = coreOn;
    coreMat.opacity = Math.min(1, coreOn * 1.4);
    core.scale.setScalar(0.85 + 0.15 * coreOn + 0.03 * Math.sin(time * 3));
    flare = Math.max(0, flare - dt * 1.1);
    const f = Math.sin(Math.min(1, 1 - flare) * Math.PI) * (flare > 0 ? 1 : 0);
    glowMat.opacity = Math.min(1, coreOn * 0.42 + f);
    glow.scale.setScalar(1.1 + coreOn * 0.8 + f * 3.2);
    haloMat.opacity = (0.25 + 0.75 * breathe) * (1 - 0.6 * open);
    floorMat.opacity = (0.2 + 0.4 * breathe) * (1 - open) + 0.3 * coreOn;

    // órbita principal
    orbitAngle += cur.orbitSpeed * dt;
    orbitSpin.rotation.y = orbitAngle;
    orbit.scale.setScalar(0.6 + 0.4 * cur.orbit);
    orbitMat.opacity = 0.62 * cur.orbit;
    for (let i = 1; i < dotMats.length; i++) dotMats[i].opacity = (i % 2 ? 1 : 0.85) * cur.orbit;
    orbit.visible = cur.orbit > 0.01;
    orbit.rotation.y = curTiltX * 0.1;

    extraMat.opacity = 0.34 * cur.extra;
    for (const e of extras) { e.spin.rotation.y += e.speed * dt * (0.4 + cur.extra); e.spin.parent!.visible = cur.extra > 0.01; }

    // anel: pulso contínuo no estágio IV, pulso único ao toque
    let ringOpacity = 0, ringScale = 1;
    if (cur.ring > 0.02) {
      const t = (time % 1.4) / 1.4;
      ringScale = 0.86 + 0.36 * t;
      ringOpacity = Math.sin(Math.min(1, t / 0.3) * Math.PI * 0.5) * (1 - t) * 0.9 * cur.ring;
    }
    if (tap >= 0) {
      tap += dt / 0.9;
      if (tap >= 1) tap = -1;
      else { ringScale = 0.9 + 0.4 * tap; ringOpacity = Math.max(ringOpacity, (1 - tap) * 0.8); }
    }
    pulseRing.scale.setScalar(ringScale);
    pulseMat.opacity = ringOpacity;
    pulseRing.visible = ringOpacity > 0.005;

    pMat.uniforms.uTime.value = time;
    pMat.uniforms.uOpacity.value = cur.particles;
    particles.rotation.y = time * 0.03 + curTiltX * 0.05;

    renderer.render(scene, camera);
    if (first) { first = false; opts.onFirstFrame(); }
  }

  function resize() {
    const size = canvas.clientWidth || 300;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(size, size, false);
    pMat.uniforms.uScale.value = (size * dpr) / 360;
  }
  resize();

  return {
    setStage,
    rotateBy(dx, dy) { yaw += dx; pitch += dy; vYaw = lerp(vYaw, dx * 60, 0.5); vPitch = lerp(vPitch, dy * 60, 0.5); },
    setDragging(on) { dragging = on; if (on) { vYaw = 0; vPitch = 0; } },
    setTilt(x, y) { tiltX = Math.max(-1, Math.min(1, x)); tiltY = Math.max(-1, Math.min(1, y)); },
    pulse() { tap = 0; },
    setRunning(on) {
      if (on === running || disposed) return;
      running = on;
      if (on) { last = performance.now(); raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
    },
    resize,
    dispose() {
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      for (const d of disposables) d.dispose();
      renderer.dispose();
    },
  };
}
