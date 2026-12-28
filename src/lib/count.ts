/**
 * A count-up's figure `ms` after it began: ease-out from 0 to `value`, never outside the two. A frame's time can be
 * earlier than the moment the count was started (it is the frame's own start), so `ms` may be below 0.
 */
export function countAt(value: number, ms: number, duration: number): number {
  const p = Math.min(1, Math.max(0, ms / duration));
  return Math.round(value * (1 - (1 - p) ** 3));
}

/** Run: node --experimental-strip-types -e "import('./src/lib/count.ts').then((m) => m.demo())" from web/. */
export function demo(): void {
  const at = [-40, -1, 0, 1, 210, 599, 600, 900].map((ms) => countAt(110, ms, 600));
  console.assert(at.every((n, i) => n >= 0 && n <= 110 && (i === 0 || n >= at[i - 1])) && at[0] === 0 && at.at(-1) === 110, `count-up: ${at}`);
  console.info("count demo: ran");
}
