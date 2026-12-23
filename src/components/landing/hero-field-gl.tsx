"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import css from "./landing.module.css";
import { pointer } from "./pointer";

// The hero's depth field: the rest of the alert queue, receding behind the one alert that is open, over a faint
// signal grid. Decoration only (aria-hidden): the cards carry bars, not words, so nothing here is content. The
// legible alert is DOM (hero-card.tsx). Loaded lazily and only on a desktop with a pointer and motion allowed.
// ponytail: plain three.js, one draw call per card variant; react-three-fiber would add two packages for one scene.

const BG = 0x070c18;
const LANES = [-5.5, 0, 5.5, 11]; // right of the headline: the horizon is behind the open alert
const ROWS = 15;
const GAP = 6; // depth between rows
const NEAR = 5;
const DEPTH = ROWS * GAP;
const FLOOR = -6.4; // the queue runs along a floor below the eye, so it climbs the screen toward the horizon
const SPEED = 0.45; // units a second, toward the viewer

function cardTexture(accent: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0f1729";
  g.fillRect(0, 0, 512, 320);
  g.strokeStyle = "#2a3a5c";
  g.lineWidth = 4;
  g.strokeRect(2, 2, 508, 316);
  g.fillStyle = "#1e2a44";
  g.fillRect(0, 62, 512, 2);
  const bar = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  bar(28, 26, 120, 12, "#8b98b0");
  bar(420, 26, 64, 12, accent);
  bar(28, 92, 300, 20, "#d6deeb");
  for (let i = 0; i < 5; i++) {
    bar(28, 144 + i * 34, 70, 9, "#5b6884");
    bar(128, 144 + i * 34, 150 + ((i * 97) % 190), 9, "#93a1bd");
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export default function HeroFieldGL() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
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
    scene.fog = new THREE.Fog(BG, 18, 96);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

    const plane = new THREE.PlaneGeometry(3.4, 2.125);
    const variants = ["#fcd34d", "#6c8fea", "#5b6884"].map((accent) => {
      const mat = new THREE.MeshBasicMaterial({ map: cardTexture(accent) });
      const mesh = new THREE.InstancedMesh(plane, mat, (LANES.length * ROWS) / 3 + 1);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; // the instances move every frame; the bounding sphere is computed once
      scene.add(mesh);
      return mesh;
    });
    // each card: its lane, its place in the queue, a small fixed offset so the rows are not a grid
    const cards = LANES.flatMap((x, l) => Array.from({ length: ROWS }, (_, r) => {
      const n = l * ROWS + r;
      return { x: x + (((n * 37) % 11) - 5) * 0.09, d0: r * GAP + (l % 2) * (GAP / 2), mesh: variants[n % 3], i: Math.floor(n / 3) };
    }));
    variants.forEach((m) => { m.count = Math.ceil(cards.length / 3); });

    const dots: number[] = [];
    for (let x = -44; x <= 44; x += 2) for (let d = 0; d <= DEPTH + 10; d += 2) dots.push(x, FLOOR - 1.3, -d);
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute("position", new THREE.Float32BufferAttribute(dots, 3));
    const grid = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: 0x446cdf, size: 0.07, transparent: true, opacity: 0.75 }));
    scene.add(grid);

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.setViewOffset(w, h, -0.22 * w, 0.3 * h, w, h); // the horizon sits above the open alert, not mid-page
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const m = new THREE.Object3D();
    const tint = new THREE.Color();
    m.rotation.y = -0.28;
    let last = 0, t = 0, cx = 0, cy = 0, shown = false;
    const frame = (now: number) => {
      t += Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      for (const c of cards) {
        const d = NEAR + ((((c.d0 - t * SPEED) % DEPTH) + DEPTH) % DEPTH);
        m.position.set(c.x, FLOOR, -d);
        m.updateMatrix();
        c.mesh.setMatrixAt(c.i, m.matrix);
        c.mesh.setColorAt(c.i, tint.setScalar(Math.min(1, (d - NEAR) / 6) * 0.62)); // arrives from dark, never pops
      }
      for (const v of variants) { v.instanceMatrix.needsUpdate = true; v.instanceColor!.needsUpdate = true; }
      grid.position.z = (t * SPEED) % 2;
      cx += (pointer.x * 0.9 - cx) * 0.05;
      cy += (pointer.y * 0.5 - cy) * 0.05;
      camera.position.set(cx, -cy, 10);
      camera.lookAt(cx * 0.3, -cy * 0.3, -40);
      renderer.render(scene, camera);
      if (!shown) { shown = true; el.dataset.ready = "true"; }
    };

    // run only while the hero is on screen and the tab is visible
    let onScreen = true;
    const sync = () => {
      last = 0;
      renderer.setAnimationLoop(onScreen && !document.hidden ? frame : null);
    };
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);

    return () => {
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", sync);
      variants.forEach((v) => { v.material.map?.dispose(); v.material.dispose(); v.dispose(); });
      plane.dispose();
      dotGeo.dispose();
      (grid.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // dispose() alone leaves the WebGL context alive
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} aria-hidden className={css.field} />;
}
