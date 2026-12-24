"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import css from "./sections.module.css";

// Five struck coins over the badge names (badge-coins.tsx). Decoration: the names, rules and counts are DOM. Each coin
// takes its glyph from the drawn medal under it, so there is one set of badge art. Units are CSS pixels.

const R = 44, THICK = 11, H = 112;

/** The glyph of a drawn medal, white on black, as a texture-sized canvas. */
async function glyphOf(medal: SVGSVGElement) {
  const inner = medal.querySelector("g")!.innerHTML;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="-7 -7 38 38" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${inner}<circle cx="12" cy="12" r="16.6" stroke-width="0.7"/></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  return c;
}
/** The glyph over a plain ground, in two colours. */
function face(glyph: HTMLCanvasElement, ground: string, ink: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.drawImage(glyph, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = ink;
  g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = "destination-over";
  g.fillStyle = ground;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export default function CoinsGL({ list, over }: { list: RefObject<HTMLUListElement | null>; over: RefObject<number> }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!, items = [...list.current!.children] as HTMLElement[];
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      return; // no WebGL: the drawn medals stay
    }
    const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--app-zoom")) || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * zoom);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = env.texture;
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-0.6, 0.9, 1);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(3, 1, 10, 4000);

    const trash: { dispose(): void }[] = [env, pmrem, renderer];
    const keep = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x; };
    const disc = keep(new THREE.CircleGeometry(R, 72)), wall = keep(new THREE.CylinderGeometry(R, R, THICK, 72, 1, true).rotateX(Math.PI / 2)), rim = keep(new THREE.TorusGeometry(R - 1, 2.6, 12, 72));
    const steel = keep(new THREE.MeshStandardMaterial({ color: 0xaebbd4, metalness: 0.95, roughness: 0.3 }));
    const coins: THREE.Group[] = [];

    const place = () => {
      const w = el.clientWidth;
      if (!w) return;
      renderer.setSize(w, H, false);
      camera.aspect = w / H;
      camera.position.z = H / 2 / Math.tan((camera.fov * Math.PI) / 360); // one unit is one CSS pixel at the coins; far off, so the outer coins are not stretched
      camera.updateProjectionMatrix();
      coins.forEach((c, i) => { c.position.x = items[i].offsetLeft + items[i].offsetWidth / 2 - w / 2; });
    };

    let t = 0, last = 0, born = 0, onScreen = false, gone = false;
    const turn = items.map(() => 0);
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      t += dt;
      const k = 1 - Math.exp(-dt * 6);
      coins.forEach((c, i) => {
        const p = 1 - (1 - Math.min(1, Math.max(0, (t - i * 0.13) / 1.5))) ** 4; // each drops in spinning, then sways
        turn[i] += ((over.current === i ? Math.PI : 0) - turn[i]) * k;
        c.rotation.set(0.1, turn[i] + (1 - p) * -9 + Math.sin(t * 0.8 + i * 0.9) * 0.34, 0);
        c.position.y = (1 - p) * 26; // no higher: the canvas ends just above a coin
        c.scale.setScalar(0.6 + 0.4 * p);
      });
      renderer.render(scene, camera);
      if (!born) { born = now; list.current?.setAttribute("data-struck", ""); }
    };
    const sync = () => { last = 0; renderer.setAnimationLoop(coins.length && onScreen && !document.hidden ? frame : null); };
    const ro = new ResizeObserver(place);
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }, { rootMargin: "0px 0px -8% 0px" });

    Promise.all(items.map((li) => glyphOf(li.querySelector("svg")!))).then((glyphs) => {
      if (gone) return;
      for (const glyph of glyphs) {
        const relief = keep(new THREE.CanvasTexture(glyph));
        const side = (ground: string, ink: string, metalness: number) =>
          keep(new THREE.MeshStandardMaterial({ map: keep(face(glyph, ground, ink)), bumpMap: relief, bumpScale: 3, metalness, roughness: 0.36 }));
        const front = new THREE.Mesh(disc, side("#8d9cba", "#eef3ff", 0.85)), back = new THREE.Mesh(disc, side("#2f55cc", "#ffffff", 0.45));
        front.position.z = THICK / 2;
        back.position.z = -THICK / 2;
        back.rotation.y = Math.PI;
        const r1 = new THREE.Mesh(rim, steel), r2 = new THREE.Mesh(rim, steel);
        r1.position.z = THICK / 2;
        r2.position.z = -THICK / 2;
        const coin = new THREE.Group().add(front, back, new THREE.Mesh(wall, steel), r1, r2);
        scene.add(coin);
        coins.push(coin);
      }
      place();
      ro.observe(el);
      return renderer.compileAsync(scene, camera);
    }).then(() => {
      if (gone) return;
      renderer.render(scene, camera); // the slow first frame, drawn early and wiped: the drawn medals are still showing
      renderer.clear();
      io.observe(el);
    }, () => {}); // a glyph that will not draw: the drawn medals stay
    document.addEventListener("visibilitychange", sync);

    const ul = list.current;
    return () => {
      gone = true;
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", sync);
      ul?.removeAttribute("data-struck");
      trash.reverse().forEach((x) => x.dispose());
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [list, over]);
  return <div ref={host} aria-hidden className={css.coinsGl} style={{ height: H }} />;
}
