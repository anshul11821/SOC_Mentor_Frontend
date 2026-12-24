import { Icon } from "@/components/icon";
import type { DiagramData } from "@/lib/soc";

/**
 * A chapter's one picture (docs/upgrade/SPEC.md, contract 2): three to seven boxes that follow one another. Side by
 * side where there is room, on two rows when they would be too narrow, stacked on a phone; the arrow after each box
 * says where to go next. It is a list to a screen reader. Drawn on the light reading surface.
 */
export function Diagram({ diagram, className = "" }: { diagram?: DiagramData | null; className?: string }) {
  if (!diagram?.boxes?.length) return null;
  const { title, boxes, note } = diagram;
  const n = boxes.length, half = n > 4 ? Math.ceil(n / 2) : n;
  return (
    <figure data-diagram className={`@container m-0 ${className}`} aria-label={title}>
      <figcaption className="text-[14px] font-semibold leading-[1.4] text-slate-900">{title}</figcaption>
      <ol style={{ "--c": half, "--all": n > 5 ? half : n } as React.CSSProperties}
        className="m-0 mt-2.5 grid list-none gap-5 p-0 @[560px]:grid-cols-[repeat(var(--c),minmax(0,1fr))] @[820px]:grid-cols-[repeat(var(--all),minmax(0,1fr))]">
        {boxes.map((b, i) => (
          <li key={i} className="relative grid min-w-0 grid-cols-[18px_minmax(0,1fr)] content-start gap-x-2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 @[560px]:block">
            <span aria-hidden className="font-mono text-[12px] leading-[20px] tabular-nums text-slate-500 @[560px]:block">{i + 1}</span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold leading-[1.4] text-slate-900 [overflow-wrap:anywhere]">{b.name}</span>
              <span className="mt-0.5 block text-[13px] leading-[1.45] text-slate-600">{b.text}</span>
            </span>
            {i < n - 1 && <span aria-hidden className={`${i === half - 1 && n > 4 ? (n > 5 ? "@[560px]:hidden" : "@[560px]:hidden @[820px]:grid") : ""} absolute -bottom-[19px] left-1/2 grid h-[18px] w-[18px] -translate-x-1/2 rotate-90 place-items-center text-sky-700 @[560px]:-right-[19px] @[560px]:bottom-auto @[560px]:left-auto @[560px]:top-1/2 @[560px]:-translate-y-1/2 @[560px]:translate-x-0 @[560px]:rotate-0`}><Icon name="chevronRight" size={16} strokeWidth={2.2} /></span>}
          </li>
        ))}
      </ol>
      {note && <p className="m-0 mt-2.5 text-[13px] leading-[1.5] text-slate-600">{note}</p>}
    </figure>
  );
}
