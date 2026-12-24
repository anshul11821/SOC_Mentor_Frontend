"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import css from "./landing.module.css";
import { pointer } from "./pointer";

// The page's one 3D world: the alert queue, receding along a floor over a faint signal grid. It is seen twice.
//   hero: the cards stand up out of the floor, a scan line passes down the queue and lifts each card it crosses, and
//         scrolling away flies the camera on into the queue.
//   close: the same queue at the foot of the page, and one card rises out of it and turns to face the reader.
// Decoration only (aria-hidden): the cards carry bars, not words, so nothing here is content. The legible alert is DOM
// (hero-card.tsx). Loaded lazily and only on a desktop with a pointer and motion allowed.
// ponytail: plain three.js, one instanced mesh per card variant; react-three-fiber would add two packages for one scene.

export type FieldMode = "hero" | "close";

const VIEW = {
  // lanes are right of the headline; the view offset puts the horizon behind the open alert
  hero: { bg: 0x070c18, lanes: [-5.5, 0, 5.5, 11, 16.5], speed: 0.6, shift: [-0.22, 0.3] },
  close: { bg: 0x0a1122, lanes: [-8.5, -3, 2.5, 8, 13.5], speed: 0.3, shift: [-0.2, 0.26] },
};
const ROWS = 15;
const GAP = 6; // depth between rows
const NEAR = 5;
const DEPTH = ROWS * GAP;
const FLOOR = -6.4; // the queue runs along a floor below the eye, so it climbs the screen toward the horizon
const SCAN = 7; // seconds between scan lines

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const easeOut = (n: number) => 1 - (1 - clamp(n)) ** 4;

function cardTexture(accent: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const g = c.getContext("2d")!;
  const bar = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  bar(0, 0, 512, 320, "#0f1729");
  g.strokeStyle = "#2f4168";
  g.lineWidth = 4;
  g.strokeRect(2, 2, 508, 316);
  bar(0, 62, 512, 2, "#1e2a44");
  bar(28, 26, 120, 12, "#8b98b0");
  bar(420, 26, 64, 12, accent);
  bar(28, 92, 300, 20, "#d6deeb");
  for (let i = 0; i < 5; i++) {
    bar(28, 144 + i * 34, 70, 9, "#5b6884");
    bar(128, 144 + i * 34, 150 + ((i * 97) % 190), 9, "#93a1bd");
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A soft bright line across the floor, for the scan. */
function lineTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "rgba(108,143,234,0)");
  grad.addColorStop(0.75, "rgba(108,143,234,0.35)");
  grad.addColorStop(0.9, "rgba(157,182,243,1)");
  grad.addColorStop(1, "rgba(108,143,234,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(c);
}

export default function FieldGL({ mode = "hero" }: { mode?: FieldMode }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    const { bg, lanes, speed, shift } = VIEW[mode];
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      return; // no WebGL: the static composition stays
    }
    const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--app-zoom")) || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * zoom);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(bg, 18, 92);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

    // a card is a thin slab: its edges catch the light, its face carries the bars
    const slab = new THREE.BoxGeometry(3.4, 2.125, 0.09);
    const edge = new THREE.MeshBasicMaterial({ color: 0x4a65a8 });
    const faces = ["#fcd34d", "#6c8fea", "#5b6884"].map((accent) => new THREE.MeshBasicMaterial({ map: cardTexture(accent) }));
    const perVariant = Math.ceil((lanes.length * ROWS) / 3);
    const variants = faces.map((face) => {
      const mesh = new THREE.InstancedMesh(slab, [edge, edge, edge, edge, face, edge], perVariant);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color()); // so the shader compiled ahead is the one with per-card colour
      mesh.frustumCulled = false; // the instances move every frame; the bounding sphere is computed once
      scene.add(mesh);
      return mesh;
    });
    // each card: its lane, its place in the queue, a small fixed offset so the rows are not a grid
    const cards = lanes.flatMap((x, l) => Array.from({ length: ROWS }, (_, r) => {
      const n = l * ROWS + r;
      return { x: x + (((n * 37) % 11) - 5) * 0.09, d0: r * GAP + (l % 2) * (GAP / 2), lag: ((n * 53) % 17) / 17, mesh: variants[n % 3], i: Math.floor(n / 3) };
    }));

    const dots: number[] = [];
    for (let x = -44; x <= 44; x += 2) for (let d = 0; d <= DEPTH + 10; d += 2) dots.push(x, FLOOR - 1.3, -d);
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute("position", new THREE.Float32BufferAttribute(dots, 3));
    const dotMat = new THREE.PointsMaterial({ color: 0x446cdf, size: 0.07, transparent: true, opacity: 0.75 });
    const grid = new THREE.Points(dotGeo, dotMat);
    scene.add(grid);

    const lineGeo = new THREE.PlaneGeometry(90, 9).rotateX(-Math.PI / 2);
    const lineMat = new THREE.MeshBasicMaterial({ map: lineTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const line = new THREE.Mesh(lineGeo, lineMat);
    line.position.y = FLOOR - 1.28;
    scene.add(line);

    // close: the one card that comes to you
    const pick = mode === "close" ? new THREE.Mesh(slab, [edge, edge, edge, edge, faces[0], edge]) : null;
    if (pick) scene.add(pick);

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.setViewOffset(w, h, shift[0] * w, shift[1] * h, w, h);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const m = new THREE.Object3D();
    const tint = new THREE.Color();
    let last = 0, t = 0, cx = 0, cy = 0, rise = 0, fly = 0, shown = false;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      t += dt;
      const box = el.getBoundingClientRect();
      const view = document.documentElement.clientHeight;
      const k = 1 - Math.exp(-dt * 7); // the same glide at any frame rate
      cx += (pointer.x * 1.5 - cx) * k * 0.5;
      cy += (pointer.y * 0.8 - cy) * k * 0.5;
      if (mode === "hero") fly += (clamp(-box.top / box.height) - fly) * k;
      else rise += (clamp(((view - box.top) / box.height - 0.35) / 0.6) - rise) * k * 0.6;

      const scan = NEAR + ((t % SCAN) / SCAN) * (DEPTH + 14) - 6;
      line.position.z = -scan;
      lineMat.opacity = 0.8 * clamp(1.15 - scan / 80) * clamp(t - 1);

      for (const c of cards) {
        const d = NEAR + ((((c.d0 - t * speed) % DEPTH) + DEPTH) % DEPTH);
        const up = easeOut((t - 0.15 - (d / DEPTH) * 1.1 - c.lag * 0.35) / 1.1); // stands up out of the floor, near rows first
        const near = clamp((d - NEAR) / 9); // the front row sinks into the floor, so it never pops out
        const hit = Math.exp(-(((d - scan) / 2.6) ** 2));
        m.position.set(c.x, FLOOR - (1 - near) ** 2 * 7 - (1 - up) * 1.6 + hit * 0.55, -d);
        m.rotation.set((up - 1) * 1.5 + (near - 1) * 0.9, -0.28 - hit * 0.22, 0);
        m.updateMatrix();
        c.mesh.setMatrixAt(c.i, m.matrix);
        c.mesh.setColorAt(c.i, tint.setScalar(Math.min(1, near * 1.6) * up * (0.6 + hit * 0.55)));
      }
      for (const v of variants) { v.instanceMatrix.needsUpdate = true; v.instanceColor!.needsUpdate = true; }
      grid.position.z = (t * speed) % 2;

      if (pick) {
        const r = easeOut(rise);
        pick.position.set(3 + r * 0.2, FLOOR + r * 4.7 + Math.sin(t * 0.9) * 0.08 * r, -16 + r * 15.5);
        pick.rotation.set((1 - r) * -1.2 + cy * 0.1, -0.42 + (1 - r) * 2.6 + cx * 0.16, (1 - r) * 0.2);
      }
      camera.position.set(cx, -cy + fly * 3, 10 - fly * 16);
      camera.lookAt(cx * 0.3, -cy * 0.3 - fly * 2, -40);
      renderer.render(scene, camera);
      if (!shown) { shown = true; el.dataset.ready = "true"; }
    };

    // run only while the scene is on screen and the tab is visible
    let onScreen = false;
    const sync = () => {
      last = 0;
      renderer.setAnimationLoop(onScreen && !document.hidden ? frame : null);
    };
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
    // one frame is drawn now, before the scene is on screen: the first one is slow (shaders, textures)
    let gone = false;
    renderer.compileAsync(scene, camera).then(() => {
      if (gone) return;
      frame(0);
      io.observe(el);
    });
    document.addEventListener("visibilitychange", sync);

    return () => {
      gone = true;
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", sync);
      variants.forEach((v) => v.dispose());
      [...faces, lineMat].forEach((x) => { x.map?.dispose(); x.dispose(); });
      [slab, dotGeo, lineGeo, edge, dotMat].forEach((x) => x.dispose());
      renderer.dispose();
      renderer.forceContextLoss(); // dispose() alone leaves the WebGL context alive
      renderer.domElement.remove();
    };
  }, [mode]);

  return <div ref={host} aria-hidden className={css.field} />;
}
